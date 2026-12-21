import {
  ROLE_ADMIN,
  ROLE_CLIENT,
  ROLE_MANICURIST,
  ROLE_SUPER_ADMIN,
  type AuthenticatedActor,
} from '../auth/actor';
import { validationError } from '../catalog/catalog.validation';
import { HttpError } from '../errors/httpError';
import type { UserRecord } from './user.types';

const ASSIGNABLE_ROLES = [ROLE_ADMIN, ROLE_MANICURIST, ROLE_CLIENT] as const;

/**
 * Builds a forbidden error with a custom safe message.
 *
 * @param message - Message returned to the client.
 * @returns HTTP 403 forbidden error.
 */
export function forbiddenError(message = 'Forbidden'): HttpError {
  return new HttpError(403, 'FORBIDDEN', message);
}

/**
 * Builds the not-found error used to hide super_admin targets.
 *
 * @returns HTTP 404 user not found error.
 */
export function userNotFoundError(): HttpError {
  return new HttpError(404, 'USER_NOT_FOUND', 'User not found');
}

/**
 * Ensures the actor is an active admin (active state is enforced by auth).
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor is not an admin.
 */
export function assertUserAdminAccess(actor: AuthenticatedActor): void {
  if (!actor.roles.includes(ROLE_ADMIN)) {
    throw forbiddenError();
  }
}

/**
 * Validates role names that an admin may assign to users.
 *
 * `super_admin` is platform-only and cannot be assigned through the API;
 * unknown role names are rejected as validation errors.
 *
 * @param roles - Requested role names.
 */
export function assertAssignableRoles(roles: readonly string[]): void {
  for (const role of roles) {
    if (role === ROLE_SUPER_ADMIN) {
      throw forbiddenError('super_admin role cannot be assigned');
    }
    if (!ASSIGNABLE_ROLES.includes(role as (typeof ASSIGNABLE_ROLES)[number])) {
      throw validationError('roles contains an unknown role');
    }
  }
}

/**
 * Validates role and store consistency for a user.
 *
 * Manicurists require exactly one store, clients cannot have a store, and the
 * client and manicurist roles cannot be combined.
 *
 * @param roles - Effective role names.
 * @param storeId - Effective store identifier or null.
 * @returns Normalized store identifier.
 */
export function resolveUserStoreAssignment(
  roles: readonly string[],
  storeId: number | null,
): number | null {
  const isClient = roles.includes(ROLE_CLIENT);
  const isManicurist = roles.includes(ROLE_MANICURIST);
  const isSuperAdmin = roles.includes(ROLE_SUPER_ADMIN);

  if (isSuperAdmin && storeId !== null) {
    throw validationError('super_admin users must not have storeId');
  }
  if (isClient && isManicurist) {
    throw validationError('client and manicurist roles cannot be combined');
  }
  if (isClient && storeId !== null) {
    throw validationError('client users must not have storeId');
  }
  if (isManicurist && storeId === null) {
    throw validationError('manicurist users require storeId');
  }

  return storeId;
}

/**
 * Ensures a user with client links keeps the client role.
 *
 * @param roles - Effective role names.
 * @param clientIds - Effective linked client identifiers.
 */
export function assertClientLinksAllowed(
  roles: readonly string[],
  clientIds: readonly number[],
): void {
  if (clientIds.length > 0 && !roles.includes(ROLE_CLIENT)) {
    throw validationError('client links can only be assigned to client users');
  }
}

/**
 * Rejects admin attempts to modify their own roles or store assignment.
 *
 * @param actor - Authenticated actor.
 * @param targetId - Target user identifier.
 * @param roles - Requested roles when present.
 * @param storeId - Requested store identifier when present.
 * @throws HttpError 403 when an actor targets their own roles or store.
 */
export function assertNoSelfPrivilegeChange(
  actor: AuthenticatedActor,
  targetId: number,
  roles: readonly string[] | undefined,
  storeId: number | null | undefined,
): void {
  if (actor.id !== targetId) {
    return;
  }
  if (roles !== undefined) {
    throw forbiddenError('Admins cannot modify their own roles');
  }
  if (storeId !== undefined) {
    throw forbiddenError('Admins cannot modify their own storeId');
  }
}

/**
 * Roles of every user stored from the platform, protected from admin CRUD.
 *
 * @param target - Persisted user record.
 * @returns True when the target holds the platform role.
 */
export function isSuperAdminTarget(target: UserRecord): boolean {
  return target.roles.includes(ROLE_SUPER_ADMIN);
}

/**
 * Ensures the actor may deactivate the target user according to store scope.
 *
 * A store-scoped admin can only deactivate manicurists of the same store and
 * never another admin. Cross-store targets are hidden as 404.
 *
 * @param actor - Authenticated admin actor.
 * @param target - Persisted target user.
 * @throws HttpError 403 or 404 when deactivation is not allowed.
 */
function assertDeactivationScope(actor: AuthenticatedActor, target: UserRecord): void {
  if (actor.id === target.id) {
    throw forbiddenError('Cannot deactivate own account');
  }

  if (actor.storeId === null) {
    return;
  }

  if (target.storeId !== actor.storeId) {
    throw userNotFoundError();
  }

  if (target.roles.includes(ROLE_ADMIN) || !target.roles.includes(ROLE_MANICURIST)) {
    throw forbiddenError();
  }
}

/**
 * Ensures the target is not the last active admin.
 *
 * @param target - Persisted target user.
 * @param activeAdminCount - Current active admin count.
 * @throws HttpError 409 when deactivating would remove the last active admin.
 */
function assertNotLastAdmin(target: UserRecord, activeAdminCount: number): void {
  if (target.active && target.roles.includes(ROLE_ADMIN) && activeAdminCount <= 1) {
    throw new HttpError(409, 'LAST_ADMIN', 'Cannot deactivate the last active admin');
  }
}

/**
 * Validates the complete deactivation policy for a target user.
 *
 * @param actor - Authenticated admin actor.
 * @param target - Persisted target user.
 * @param activeAdminCount - Current active admin count.
 * @throws HttpError 403, 404 or 409 when deactivation is not allowed.
 */
export function assertCanDeactivateUser(
  actor: AuthenticatedActor,
  target: UserRecord,
  activeAdminCount: number,
): void {
  if (isSuperAdminTarget(target)) {
    throw userNotFoundError();
  }

  assertDeactivationScope(actor, target);
  assertNotLastAdmin(target, activeAdminCount);
}
