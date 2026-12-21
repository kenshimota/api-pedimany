import { ROLE_CLIENT } from './actor';
import type { ClientRepository } from '../clients/client.repository';
import { validationError } from '../catalog/catalog.validation';
import { HttpError } from '../errors/httpError';
import type { UserRepository } from '../users/user.repository';
import type { LinkedClientRecord, UserRecord } from '../users/user.types';
import {
  invalidClientLinkError,
  invalidCredentialsError,
  rateLimitError,
  rethrowRegistrationError,
} from './auth.errors';
import { toAuthProfile } from './auth.support';
import type { AuthProfile, LoginResult, LogoutResult, RegisterInput } from './auth.types';
import { parseLoginInput, parseRegisterInput } from './auth.validation';
import {
  DEFAULT_LOGIN_ACCOUNT_LIMIT,
  DEFAULT_LOGIN_IP_LIMIT,
  DEFAULT_REGISTRATION_IP_LIMIT,
  InMemoryAttemptRateLimiter,
  type AttemptRateLimiter,
} from './rate-limiter';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from './password';
import type { SessionRepository } from './session.repository';
import { generateSessionToken } from './token';

const DEFAULT_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface AuthRateLimiters {
  loginIp: AttemptRateLimiter;
  loginAccount: AttemptRateLimiter;
  registration: AttemptRateLimiter;
}

export interface AuthServiceDependencies {
  userRepository: UserRepository;
  sessionRepository: SessionRepository;
  clientRepository: ClientRepository;
  clock?: () => Date;
  sessionTtlMs?: number;
  rateLimiters?: Partial<AuthRateLimiters>;
}

/**
 * Application service implementing authentication and client registration.
 */
export class AuthService {
  private readonly userRepository: UserRepository;
  private readonly sessionRepository: SessionRepository;
  private readonly clientRepository: ClientRepository;
  private readonly clock: () => Date;
  private readonly sessionTtlMs: number;
  private readonly loginIpLimiter: AttemptRateLimiter;
  private readonly loginAccountLimiter: AttemptRateLimiter;
  private readonly registrationLimiter: AttemptRateLimiter;

  /**
   * Creates an authentication service backed by injected dependencies.
   *
   * @param dependencies - Repositories, clock, session TTL and rate limiters.
   */
  public constructor(dependencies: AuthServiceDependencies) {
    this.userRepository = dependencies.userRepository;
    this.sessionRepository = dependencies.sessionRepository;
    this.clientRepository = dependencies.clientRepository;
    this.clock = dependencies.clock ?? (() => new Date());
    this.sessionTtlMs = dependencies.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS;
    this.loginIpLimiter =
      dependencies.rateLimiters?.loginIp ?? new InMemoryAttemptRateLimiter(DEFAULT_LOGIN_IP_LIMIT);
    this.loginAccountLimiter =
      dependencies.rateLimiters?.loginAccount ??
      new InMemoryAttemptRateLimiter(DEFAULT_LOGIN_ACCOUNT_LIMIT);
    this.registrationLimiter =
      dependencies.rateLimiters?.registration ??
      new InMemoryAttemptRateLimiter(DEFAULT_REGISTRATION_IP_LIMIT);
  }

  /**
   * Authenticates active users and creates an opaque token session.
   *
   * Attempts are atomically reserved before verifying the password against
   * independent per-IP and per-account limits. Errors are generic for unknown
   * users, wrong passwords and inactive accounts.
   *
   * @param payload - Raw login request body.
   * @param clientKey - Client network identifier used for rate limiting.
   * @returns Raw bearer token, expiration and safe user profile.
   */
  public async login(payload: unknown, clientKey: string): Promise<LoginResult> {
    const input = parseLoginInput(payload);
    const ipKey = `login:ip:${clientKey}`;
    const accountKey = `login:account:${input.email}`;
    const ipStatus = this.loginIpLimiter.check(ipKey);
    const accountStatus = this.loginAccountLimiter.check(accountKey);

    if (!ipStatus.allowed || !accountStatus.allowed) {
      throw rateLimitError(
        Math.max(ipStatus.retryAfterSeconds, accountStatus.retryAfterSeconds),
        'Too many login attempts. Please try again later',
      );
    }

    this.loginIpLimiter.reserve(ipKey);
    this.loginAccountLimiter.reserve(accountKey);
    const user = await this.userRepository.findAuthByEmail(input.email);
    const matches = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

    if (!user || !matches || !user.active) {
      throw invalidCredentialsError();
    }

    this.loginAccountLimiter.reset(accountKey);
    const now = this.clock();
    const { token, tokenHash } = generateSessionToken();
    const expiresAt = new Date(now.getTime() + this.sessionTtlMs);
    await this.sessionRepository.create({ userId: user.id, tokenHash, expiresAt });
    const links = await this.userRepository.listLinkedClients(user.id);

    return { token, expiresAt, user: toAuthProfile(user, links) };
  }

  /**
   * Revokes the current session referenced by the request.
   *
   * @param sessionId - Session identifier attached by authentication middleware.
   * @returns Logout confirmation.
   */
  public async logout(sessionId: number | undefined): Promise<LogoutResult> {
    if (sessionId === undefined) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Unauthorized');
    }

    const revoked = await this.sessionRepository.revokeById(sessionId, this.clock());

    if (!revoked) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Unauthorized');
    }

    return { loggedOut: true };
  }

  /**
   * Loads the safe profile of an active authenticated user.
   *
   * @param userId - Authenticated user identifier.
   * @returns Profile with roles, store and user_clients links.
   */
  public async getProfile(userId: number): Promise<AuthProfile> {
    const user = await this.requireActiveUser(userId);
    const links = await this.userRepository.listLinkedClients(user.id);
    return toAuthProfile(user, links);
  }

  /**
   * Lists linked client records for the authenticated user without notes.
   *
   * @param userId - Authenticated user identifier.
   * @returns Linked client records.
   */
  public async listLinkedClients(userId: number): Promise<LinkedClientRecord[]> {
    await this.requireActiveUser(userId);
    return this.userRepository.listLinkedClients(userId);
  }

  /**
   * Registers a client account and links verified existing client records.
   *
   * Registration attempts are rate limited per client IP and reserved before
   * processing to prevent concurrent abuse.
   *
   * @param payload - Raw registration request body.
   * @param clientKey - Client network identifier used for rate limiting.
   * @returns Created safe profile with roles `['client']`.
   */
  public async register(payload: unknown, clientKey: string): Promise<AuthProfile> {
    const status = this.registrationLimiter.reserve(`register:ip:${clientKey}`);

    if (!status.allowed) {
      throw rateLimitError(
        status.retryAfterSeconds,
        'Too many registration attempts. Please try again later',
      );
    }

    const input = parseRegisterInput(payload);
    const clientIds = await this.verifyClientLinks(input);
    const passwordHash = await hashPassword(input.password);

    try {
      const user = await this.userRepository.create({
        storeId: null,
        fullName: input.fullName,
        email: input.email,
        passwordHash,
        roles: [ROLE_CLIENT],
        clientIds,
      });
      const links = await this.userRepository.listLinkedClients(user.id);
      return toAuthProfile(user, links);
    } catch (error) {
      rethrowRegistrationError(error);
    }
  }

  /**
   * Validates each registration link against stored client contact data.
   *
   * The client must be active, match the supplied phone, have a non-null email
   * equal to the account email (records without email cannot self-register),
   * belong to a unique store and not be actively linked to another user.
   *
   * @param input - Validated registration input.
   * @returns Verified client identifiers.
   */
  private async verifyClientLinks(input: RegisterInput): Promise<number[]> {
    const storeIds = new Set<number>();
    const clientIds: number[] = [];

    for (const link of input.clientLinks) {
      const client = await this.clientRepository.findById(link.clientId);

      if (!client || !client.active || client.phone !== link.phone) {
        throw invalidClientLinkError();
      }
      if (client.email === null || client.email !== input.email) {
        throw invalidClientLinkError();
      }
      if (storeIds.has(client.storeId)) {
        throw validationError('clientLinks must contain at most one client per store');
      }

      storeIds.add(client.storeId);
      clientIds.push(client.id);
    }

    const conflicts = await this.userRepository.findActiveClientLinkConflicts(clientIds);

    if (conflicts.length > 0) {
      throw invalidClientLinkError();
    }

    return clientIds;
  }

  /**
   * Loads an active user or rejects the request with 401.
   *
   * @param userId - User identifier.
   * @returns Active user record.
   */
  private async requireActiveUser(userId: number): Promise<UserRecord> {
    const user = await this.userRepository.findById(userId);

    if (!user || !user.active) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Unauthorized');
    }

    return user;
  }
}
