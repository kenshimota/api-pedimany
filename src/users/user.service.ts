import { ROLE_ADMIN, type AuthenticatedActor } from '../auth/actor';
import { hashPassword } from '../auth/password';
import type { SessionRepository } from '../auth/session.repository';
import { buildPagination, calculateOffset } from '../catalog/catalog.pagination';
import type { ClientRepository } from '../clients/client.repository';
import { HttpError } from '../errors/httpError';
import type { StoreRepository } from '../stores/store.repository';
import type { UpcomingAppointmentChecker } from './upcoming-appointment.checker';
import { rethrowUserRepositoryError } from './user.errors';
import {
  assertAssignableRoles,
  assertCanDeactivateUser,
  assertClientLinksAllowed,
  assertNoSelfPrivilegeChange,
  assertUserAdminAccess,
  resolveUserStoreAssignment,
  userNotFoundError,
} from './user.policy';
import {
  assertScopedAdminCanCreate,
  assertScopedAdminCanUpdate,
  assertVisibleUserTarget,
  resolveScopedListStoreId,
} from './user.scope.policy';
import {
  assertUserStoreExists,
  validateUserAssignment,
  validateUserClientLinks,
} from './user.references';
import type { UserRepository } from './user.repository';
import { toUserDetailView, toUserView } from './user.support';
import type { UserDetailView, UserListResult, UserRecord } from './user.types';
import {
  parseCreateUserInput,
  parseUpdateUserInput,
  parseUserId,
  parseUserListQuery,
} from './user.validation';

export interface UserServiceDependencies {
  userRepository: UserRepository;
  storeRepository: StoreRepository;
  clientRepository: ClientRepository;
  sessionRepository: SessionRepository;
  upcomingAppointmentChecker: UpcomingAppointmentChecker;
  clock?: () => Date;
}

/**
 * Application service implementing admin user management and logical deletion.
 */
export class UserService {
  private readonly dependencies: UserServiceDependencies;
  private readonly clock: () => Date;

  /**
   * Creates a user service backed by injected dependencies.
   *
   * @param dependencies - Repositories, appointment checker and optional clock.
   */
  public constructor(dependencies: UserServiceDependencies) {
    this.dependencies = dependencies;
    this.clock = dependencies.clock ?? (() => new Date());
  }

  /**
   * Lists users visible to an admin, excluding super_admin accounts.
   *
   * @param actor - Authenticated actor.
   * @param query - Raw Express query parameters.
   * @returns Paginated user list without credentials.
   */
  public async list(actor: AuthenticatedActor, query: unknown): Promise<UserListResult> {
    assertUserAdminAccess(actor);
    const input = parseUserListQuery(query);
    const storeId = resolveScopedListStoreId(actor, input.storeId);
    const result = await this.dependencies.userRepository.findMany({
      search: input.search,
      role: input.role,
      storeId,
      active: input.active,
      excludeSuperAdmin: true,
      limit: input.pageSize,
      offset: calculateOffset(input.page, input.pageSize),
    });

    return {
      data: result.rows.map(toUserView),
      pagination: buildPagination(input.page, input.pageSize, result.count),
    };
  }

  /**
   * Obtains a user detail with its client links.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns User detail without credentials.
   */
  public async get(actor: AuthenticatedActor, rawId: unknown): Promise<UserDetailView> {
    assertUserAdminAccess(actor);
    const target = await this.loadVisibleTarget(actor, parseUserId(rawId));
    const links = await this.dependencies.userRepository.listLinkedClients(target.id);
    return toUserDetailView(target, links);
  }

  /**
   * Creates a user with multiple roles, store assignment and client links.
   *
   * @param actor - Authenticated actor.
   * @param payload - Raw request body.
   * @returns Created user detail without credentials.
   */
  public async create(actor: AuthenticatedActor, payload: unknown): Promise<UserDetailView> {
    assertUserAdminAccess(actor);
    const input = parseCreateUserInput(payload);
    assertScopedAdminCanCreate(actor, input.roles, input.storeId, input.clientIds);
    const storeId = await validateUserAssignment(input, this.dependencies);
    const passwordHash = await hashPassword(input.password);

    try {
      const created = await this.dependencies.userRepository.create({
        storeId,
        fullName: input.fullName,
        email: input.email,
        passwordHash,
        roles: input.roles,
        clientIds: input.clientIds,
      });
      const links = await this.dependencies.userRepository.listLinkedClients(created.id);
      return toUserDetailView(created, links);
    } catch (error) {
      rethrowUserRepositoryError(error);
    }
  }

  /**
   * Updates a user, enforcing role/store/client link invariants and
   * preventing self role changes.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @param payload - Raw request body.
   * @returns Updated user detail without credentials.
   */
  public async update(
    actor: AuthenticatedActor,
    rawId: unknown,
    payload: unknown,
  ): Promise<UserDetailView> {
    assertUserAdminAccess(actor);
    const id = parseUserId(rawId);
    const existing = await this.loadVisibleTarget(actor, id);
    const input = parseUpdateUserInput(payload);
    assertNoSelfPrivilegeChange(actor, id, input.roles, input.storeId);
    assertScopedAdminCanUpdate(actor, existing, {
      roles: input.roles,
      storeId: input.storeId,
      clientIds: input.clientIds,
    });

    const nextRoles = input.roles ?? existing.roles;
    const nextStoreId = input.storeId !== undefined ? input.storeId : existing.storeId;
    const nextClientIds = input.clientIds ?? existing.clientIds;

    if (input.roles !== undefined) {
      assertAssignableRoles(input.roles);
    }

    const storeId = resolveUserStoreAssignment(nextRoles, nextStoreId);
    if (input.storeId !== undefined && storeId !== null) {
      await assertUserStoreExists(storeId, this.dependencies);
    }
    assertClientLinksAllowed(nextRoles, nextClientIds);
    if (input.clientIds !== undefined) {
      await validateUserClientLinks(input.clientIds, this.dependencies, id);
    }

    const passwordHash =
      input.password !== undefined ? await hashPassword(input.password) : undefined;

    try {
      const updated = await this.dependencies.userRepository.update(id, {
        storeId: input.storeId !== undefined ? storeId : undefined,
        fullName: input.fullName,
        email: input.email,
        passwordHash,
        roles: input.roles,
        clientIds: input.clientIds,
      });

      if (!updated) {
        throw userNotFoundError();
      }
      if (passwordHash !== undefined) {
        await this.dependencies.sessionRepository.revokeAllForUser(id, this.clock());
      }

      const links = await this.dependencies.userRepository.listLinkedClients(id);
      return toUserDetailView(updated, links);
    } catch (error) {
      rethrowUserRepositoryError(error);
    }
  }

  /**
   * Performs a logical deletion by marking a staff user inactive.
   *
   * Enforces admin/store rules, blocks users with future active appointments,
   * revokes all active sessions and never deletes the row.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Deactivated user detail without credentials.
   */
  public async deactivate(actor: AuthenticatedActor, rawId: unknown): Promise<UserDetailView> {
    assertUserAdminAccess(actor);
    const id = parseUserId(rawId);
    const target = await this.loadTarget(id);
    const adminCount = target.roles.includes(ROLE_ADMIN)
      ? await this.dependencies.userRepository.countActiveAdmins()
      : 0;
    assertCanDeactivateUser(actor, target, adminCount);
    await this.assertNoFutureAppointments(target);

    const deactivated = await this.dependencies.userRepository.deactivate(id);

    if (!deactivated) {
      throw userNotFoundError();
    }
    await this.dependencies.sessionRepository.revokeAllForUser(id, this.clock());
    const links = await this.dependencies.userRepository.listLinkedClients(id);
    return toUserDetailView(deactivated, links);
  }

  /**
   * Loads a target user or throws 404.
   *
   * @param id - User identifier.
   * @returns Persisted user record.
   */
  private async loadTarget(id: number): Promise<UserRecord> {
    const target = await this.dependencies.userRepository.findById(id);

    if (!target) {
      throw userNotFoundError();
    }

    return target;
  }

  /**
   * Loads a target user hiding super_admin and cross-store targets as 404.
   *
   * @param actor - Authenticated admin actor.
   * @param id - User identifier.
   * @returns Visible user record.
   */
  private async loadVisibleTarget(actor: AuthenticatedActor, id: number): Promise<UserRecord> {
    const target = await this.loadTarget(id);
    assertVisibleUserTarget(actor, target);
    return target;
  }

  /**
   * Rejects deactivation when the user has future active appointments.
   *
   * @param target - Persisted target user.
   * @throws HttpError 409 when future active appointments exist.
   */
  private async assertNoFutureAppointments(target: UserRecord): Promise<void> {
    if (!target.active) {
      return;
    }

    const blocked = await this.dependencies.upcomingAppointmentChecker.hasFutureActiveAppointments(
      target.id,
      this.clock(),
    );

    if (blocked) {
      throw new HttpError(
        409,
        'USER_HAS_ACTIVE_APPOINTMENTS',
        'Cannot deactivate a user with future active appointments',
      );
    }
  }
}
