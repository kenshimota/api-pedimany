import { ROLE_ADMIN, ROLE_CLIENT, type AuthenticatedActor } from '../auth/actor';
import type { UserRecord } from './user.types';
import { forbiddenError, isSuperAdminTarget, userNotFoundError } from './user.policy';

/**
 * Resolves the store filter for a user list according to admin scope.
 *
 * @param actor - Authenticated admin actor.
 * @param requestedStoreId - Optional store filter from the query string.
 * @returns Effective store filter.
 * @throws HttpError 403 when a store-scoped admin filters another store.
 */
export function resolveScopedListStoreId(
  actor: AuthenticatedActor,
  requestedStoreId: number | undefined,
): number | undefined {
  if (actor.storeId === null) {
    return requestedStoreId;
  }
  if (requestedStoreId !== undefined && requestedStoreId !== actor.storeId) {
    throw forbiddenError('Store admins can only list users from their own store');
  }

  return actor.storeId;
}

/**
 * Ensures a store-scoped admin only creates in-scope staff users.
 *
 * Store-scoped admins cannot grant admin/client roles, cannot create global
 * users without a store, cannot choose another store and cannot manage client
 * links.
 *
 * @param actor - Authenticated admin actor.
 * @param roles - Requested role names.
 * @param storeId - Requested store identifier or null.
 * @param clientIds - Requested client links.
 * @throws HttpError 403 when creation escapes the actor store scope.
 */
export function assertScopedAdminCanCreate(
  actor: AuthenticatedActor,
  roles: readonly string[],
  storeId: number | null,
  clientIds: readonly number[],
): void {
  if (actor.storeId === null) {
    return;
  }
  if (roles.includes(ROLE_ADMIN)) {
    throw forbiddenError('Store admins cannot assign admin role');
  }
  if (storeId !== actor.storeId) {
    throw forbiddenError('Store admins can only manage users of their own store');
  }
  if (roles.includes(ROLE_CLIENT)) {
    throw forbiddenError('Store admins cannot create client accounts');
  }
  if (clientIds.length > 0) {
    throw forbiddenError('Store admins cannot manage client links');
  }
}

/**
 * Ensures a store-scoped admin only updates in-scope non-admin users.
 *
 * @param actor - Authenticated admin actor.
 * @param target - Persisted target user.
 * @param changes - Requested role, store and client link changes.
 * @throws HttpError 403 or 404 when the update escapes the actor scope.
 */
export function assertScopedAdminCanUpdate(
  actor: AuthenticatedActor,
  target: UserRecord,
  changes: {
    roles?: readonly string[];
    storeId?: number | null;
    clientIds?: readonly number[];
  },
): void {
  if (actor.storeId === null) {
    return;
  }
  if (target.storeId !== actor.storeId) {
    throw userNotFoundError();
  }
  if (target.roles.includes(ROLE_ADMIN) && target.id !== actor.id) {
    throw forbiddenError('Store admins cannot modify admin users');
  }
  if (changes.roles?.includes(ROLE_ADMIN)) {
    throw forbiddenError('Store admins cannot assign admin role');
  }
  if (changes.roles?.includes(ROLE_CLIENT)) {
    throw forbiddenError('Store admins cannot assign client role');
  }
  if (changes.storeId !== undefined && changes.storeId !== actor.storeId) {
    throw forbiddenError('Store admins can only manage users of their own store');
  }
  if (changes.clientIds !== undefined && changes.clientIds.length > 0) {
    throw forbiddenError('Store admins cannot manage client links');
  }
}

/**
 * Ensures a target user is visible to the admin actor's cross-store scope.
 *
 * @param actor - Authenticated admin actor.
 * @param target - Persisted target user.
 * @throws HttpError 404 when the target is hidden from the actor.
 */
export function assertVisibleUserTarget(actor: AuthenticatedActor, target: UserRecord): void {
  if (isSuperAdminTarget(target)) {
    throw userNotFoundError();
  }
  if (actor.storeId !== null && target.storeId !== actor.storeId) {
    throw userNotFoundError();
  }
}
