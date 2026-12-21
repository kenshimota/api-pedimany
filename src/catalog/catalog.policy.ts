import { ROLE_ADMIN, ROLE_CLIENT, ROLE_MANICURIST, type AuthenticatedActor } from '../auth/actor';
import { HttpError } from '../errors/httpError';
import { validationError } from './catalog.validation';

const CATALOG_READ_ROLES = [ROLE_ADMIN, ROLE_MANICURIST, ROLE_CLIENT] as const;

/**
 * Builds a generic forbidden error.
 *
 * @returns HTTP 403 forbidden error.
 */
export function createForbiddenError(): HttpError {
  return new HttpError(403, 'FORBIDDEN', 'Forbidden');
}

/**
 * Checks whether an actor has a specific role.
 *
 * @param actor - Authenticated actor.
 * @param role - Role name to check.
 * @returns True when the role is assigned.
 */
export function hasRole(actor: AuthenticatedActor, role: string): boolean {
  return actor.roles.includes(role);
}

/**
 * Checks whether an actor has staff privileges (admin or manicurist).
 *
 * @param actor - Authenticated actor.
 * @returns True when the actor is admin or manicurist.
 */
export function isStaffActor(actor: AuthenticatedActor): boolean {
  return hasRole(actor, ROLE_ADMIN) || hasRole(actor, ROLE_MANICURIST);
}

/**
 * Checks whether an actor manages a store as admin or manicurist staff.
 *
 * @param actor - Authenticated actor.
 * @param storeId - Store identifier of the record being managed.
 * @returns True when the actor has staff access to the store.
 */
export function canManageStore(actor: AuthenticatedActor, storeId: number): boolean {
  if (hasRole(actor, ROLE_ADMIN)) {
    return true;
  }

  return hasRole(actor, ROLE_MANICURIST) && actor.storeId === storeId;
}

/**
 * Ensures the actor can read catalog endpoints.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor has no catalog-related role.
 */
export function assertCatalogReadAccess(actor: AuthenticatedActor): void {
  const allowed = CATALOG_READ_ROLES.some((role) => hasRole(actor, role));

  if (!allowed) {
    throw createForbiddenError();
  }
}

/**
 * Ensures the actor can write store-scoped service catalog entries.
 *
 * Admins can manage every store; manicurists only their assigned store.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor is not admin or manicurist.
 */
export function assertServiceWriteAccess(actor: AuthenticatedActor): void {
  if (!isStaffActor(actor)) {
    throw createForbiddenError();
  }
}

/**
 * Ensures the actor can write shared service categories.
 *
 * Categories are a shared catalog, so only admins may modify them.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor is not an admin.
 */
export function assertCategoryWriteAccess(actor: AuthenticatedActor): void {
  if (!hasRole(actor, ROLE_ADMIN)) {
    throw createForbiddenError();
  }
}

/**
 * Resolves the store of a manicurist and rejects requests for other stores.
 *
 * @param actor - Authenticated manicurist actor.
 * @param requestedStoreId - Optional store identifier from the request.
 * @returns Store assigned to the manicurist.
 * @throws HttpError 403 when the manicurist has no store or requests another one.
 */
export function resolveManicuristStoreId(
  actor: AuthenticatedActor,
  requestedStoreId?: number,
): number {
  if (actor.storeId === null) {
    throw createForbiddenError();
  }

  if (requestedStoreId !== undefined && requestedStoreId !== actor.storeId) {
    throw createForbiddenError();
  }

  return actor.storeId;
}

/**
 * Resolves the store assigned to a new service according to the actor scope.
 *
 * @param actor - Authenticated actor.
 * @param requestedStoreId - Optional store identifier from the request.
 * @returns Store identifier to persist.
 * @throws HttpError 400 or 403 when the store cannot be resolved.
 */
export function resolveServiceCreateStoreId(
  actor: AuthenticatedActor,
  requestedStoreId?: number,
): number {
  assertServiceWriteAccess(actor);

  if (hasRole(actor, ROLE_ADMIN)) {
    if (requestedStoreId !== undefined) {
      return requestedStoreId;
    }
    if (actor.storeId !== null) {
      return actor.storeId;
    }
    throw validationError('storeId is required');
  }

  return resolveManicuristStoreId(actor, requestedStoreId);
}
