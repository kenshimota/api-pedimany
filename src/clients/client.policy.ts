import { ROLE_ADMIN, ROLE_CLIENT, ROLE_MANICURIST, type AuthenticatedActor } from '../auth/actor';
import { HttpError } from '../errors/httpError';
import { validationError } from './client.normalization';
import type { ClientRecord } from './client.types';

const CLIENT_ACCESS_ROLES = [ROLE_ADMIN, ROLE_MANICURIST, ROLE_CLIENT] as const;

/**
 * Builds a generic forbidden error.
 *
 * @returns HTTP 403 forbidden error.
 */
function createForbiddenError(): HttpError {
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
 * Checks whether an actor manages a store as admin or manicurist staff.
 *
 * Admins manage every store; manicurists only manage their assigned store.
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
 * Resolves the store of a manicurist and rejects requests for other stores.
 *
 * @param actor - Authenticated manicurist actor.
 * @param requestedStoreId - Optional store identifier from the request.
 * @returns Store assigned to the manicurist.
 * @throws HttpError 403 when the manicurist has no store or requests another one.
 */
function resolveManicuristStoreId(actor: AuthenticatedActor, requestedStoreId?: number): number {
  if (actor.storeId === null) {
    throw createForbiddenError();
  }

  if (requestedStoreId !== undefined && requestedStoreId !== actor.storeId) {
    throw createForbiddenError();
  }

  return actor.storeId;
}

/**
 * Ensures the actor can use client endpoints.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor has no client-related role.
 */
export function assertHasClientAccess(actor: AuthenticatedActor): void {
  const allowed = CLIENT_ACCESS_ROLES.some((role) => hasRole(actor, role));

  if (!allowed) {
    throw createForbiddenError();
  }
}

/**
 * Resolves the store assigned to a new client according to the actor scope.
 *
 * @param actor - Authenticated actor.
 * @param requestedStoreId - Optional store identifier from the request.
 * @returns Store identifier to persist.
 * @throws HttpError 400 or 403 when the store cannot be resolved.
 */
export function resolveCreateStoreId(actor: AuthenticatedActor, requestedStoreId?: number): number {
  assertHasClientAccess(actor);

  if (hasRole(actor, ROLE_ADMIN)) {
    if (requestedStoreId !== undefined) {
      return requestedStoreId;
    }
    if (actor.storeId !== null) {
      return actor.storeId;
    }
    throw validationError('storeId is required');
  }

  if (hasRole(actor, ROLE_MANICURIST)) {
    return resolveManicuristStoreId(actor, requestedStoreId);
  }

  throw new HttpError(403, 'FORBIDDEN', 'Client accounts cannot create client records');
}

export interface ListScope {
  storeId?: number;
  clientIds?: readonly number[];
  unionScope?: boolean;
}

/**
 * Resolves list filters enforced by the actor role and store scope.
 *
 * Combined manicurist+client actors see their store records plus their own
 * linked client records from other stores, evaluated with union semantics.
 *
 * @param actor - Authenticated actor.
 * @param requestedStoreId - Optional store filter from the query string.
 * @returns Effective store and/or linked client identifiers.
 * @throws HttpError 403 when staff attempts to query another store.
 */
export function resolveListScope(actor: AuthenticatedActor, requestedStoreId?: number): ListScope {
  assertHasClientAccess(actor);

  if (hasRole(actor, ROLE_ADMIN)) {
    return requestedStoreId === undefined ? {} : { storeId: requestedStoreId };
  }

  const isManicurist = hasRole(actor, ROLE_MANICURIST);
  const isClient = hasRole(actor, ROLE_CLIENT);

  if (isManicurist && (actor.storeId !== null || !isClient)) {
    const storeId = resolveManicuristStoreId(actor, requestedStoreId);
    const includesClientScope =
      isClient && requestedStoreId === undefined && actor.clientIds.length > 0;

    return includesClientScope
      ? { storeId, clientIds: actor.clientIds, unionScope: true }
      : { storeId };
  }

  return requestedStoreId === undefined
    ? { clientIds: actor.clientIds }
    : { storeId: requestedStoreId, clientIds: actor.clientIds };
}

/**
 * Checks whether an actor may see all user links of a client record.
 *
 * Staff with access to the record sees its full administrative link list;
 * client accounts only see their own account link.
 *
 * @param actor - Authenticated actor.
 * @param client - Persisted client record.
 * @returns True when all links can be exposed.
 */
export function canViewAllClientLinks(actor: AuthenticatedActor, client: ClientRecord): boolean {
  return canManageStore(actor, client.storeId);
}

/**
 * Checks whether an actor may read or update a specific client record.
 *
 * Admins have global access, manicurists are restricted to their store and
 * client accounts to their linked records.
 *
 * @param actor - Authenticated actor.
 * @param client - Persisted client record.
 * @returns True when access is allowed.
 */
export function canAccessClient(actor: AuthenticatedActor, client: ClientRecord): boolean {
  if (canManageStore(actor, client.storeId)) {
    return true;
  }

  return hasRole(actor, ROLE_CLIENT) && actor.clientIds.includes(client.id);
}

/**
 * Ensures an actor may deactivate a client record.
 *
 * Only admin and manicurist staff from the same store can deactivate records;
 * client accounts only read or update their own contact data.
 *
 * @param actor - Authenticated actor.
 * @param client - Persisted client record.
 * @throws HttpError 403 when deactivation is not allowed.
 */
export function assertCanDeactivateClient(actor: AuthenticatedActor, client: ClientRecord): void {
  if (!canManageStore(actor, client.storeId)) {
    throw createForbiddenError();
  }
}
