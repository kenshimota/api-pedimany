import { ROLE_CLIENT } from './actor';
import type { ClientRepository } from '../clients/client.repository';
import { validationError } from '../catalog/catalog.validation';
import { HttpError } from '../errors/httpError';
import {
  DuplicateUserEmailError,
  InvalidUserReferenceError,
  InvalidUserRoleError,
  type UserRepository,
} from '../users/user.repository';
import type { LinkedClientRecord, UserRecord } from '../users/user.types';
import { toAuthProfile } from './auth.support';
import type { AuthProfile, LoginResult, LogoutResult, RegisterInput } from './auth.types';
import { parseLoginInput, parseRegisterInput } from './auth.validation';
import { InMemoryLoginRateLimiter, type LoginRateLimiter } from './login.rate-limiter';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from './password';
import type { SessionRepository } from './session.repository';
import { generateSessionToken } from './token';

const DEFAULT_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface AuthServiceDependencies {
  userRepository: UserRepository;
  sessionRepository: SessionRepository;
  clientRepository: ClientRepository;
  clock?: () => Date;
  sessionTtlMs?: number;
  rateLimiter?: LoginRateLimiter;
}

/**
 * Builds the generic invalid credentials error.
 *
 * @returns HTTP 401 error with a message that does not reveal account state.
 */
function invalidCredentialsError(): HttpError {
  return new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
}

/**
 * Builds the generic unverifiable client link error.
 *
 * @returns HTTP 400 error without revealing which field failed.
 */
function invalidClientLinkError(): HttpError {
  return new HttpError(400, 'INVALID_CLIENT_LINK', 'Client link could not be verified');
}

/**
 * Maps repository errors raised while creating a client account.
 *
 * @param error - Error thrown by the repository.
 * @throws HttpError 409 when the email is already registered.
 */
function rethrowRegistrationError(error: unknown): never {
  if (error instanceof DuplicateUserEmailError) {
    throw new HttpError(409, 'EMAIL_ALREADY_REGISTERED', 'Email is already registered');
  }

  if (error instanceof InvalidUserReferenceError) {
    throw invalidClientLinkError();
  }

  if (error instanceof InvalidUserRoleError) {
    throw new Error('Client role is not seeded');
  }

  throw error;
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
  private readonly rateLimiter: LoginRateLimiter;

  /**
   * Creates an authentication service backed by injected dependencies.
   *
   * @param dependencies - Repositories, clock, session TTL and rate limiter.
   */
  public constructor(dependencies: AuthServiceDependencies) {
    this.userRepository = dependencies.userRepository;
    this.sessionRepository = dependencies.sessionRepository;
    this.clientRepository = dependencies.clientRepository;
    this.clock = dependencies.clock ?? (() => new Date());
    this.sessionTtlMs = dependencies.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS;
    this.rateLimiter = dependencies.rateLimiter ?? new InMemoryLoginRateLimiter();
  }

  /**
   * Authenticates active users and creates an opaque token session.
   *
   * Failed attempts are rate limited per client key and email. Errors are
   * generic for unknown users, wrong passwords and inactive accounts.
   *
   * @param payload - Raw login request body.
   * @param clientKey - Client network identifier used for rate limiting.
   * @returns Raw bearer token, expiration and safe user profile.
   */
  public async login(payload: unknown, clientKey: string): Promise<LoginResult> {
    const input = parseLoginInput(payload);
    const key = `${clientKey}:${input.email}`;
    const status = this.rateLimiter.check(key);

    if (!status.allowed) {
      throw new HttpError(
        429,
        'TOO_MANY_ATTEMPTS',
        'Too many login attempts. Please try again later',
      );
    }

    const user = await this.userRepository.findAuthByEmail(input.email);
    const matches = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

    if (!user || !matches || !user.active) {
      this.rateLimiter.recordFailure(key);
      throw invalidCredentialsError();
    }

    this.rateLimiter.reset(key);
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
   * @param payload - Raw registration request body.
   * @returns Created safe profile with roles `['client']`.
   */
  public async register(payload: unknown): Promise<AuthProfile> {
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
   * Validates each registration link against the stored client contact data.
   *
   * A matching phone is required, and when the client record has an email the
   * account email must match it. Only one client record per store is allowed.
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
      if (client.email !== null && client.email !== input.email) {
        throw invalidClientLinkError();
      }
      if (storeIds.has(client.storeId)) {
        throw validationError('clientLinks must contain at most one client per store');
      }

      storeIds.add(client.storeId);
      clientIds.push(client.id);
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
