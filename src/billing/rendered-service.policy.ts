import { ROLE_ADMIN, ROLE_CLIENT, ROLE_MANICURIST, type AuthenticatedActor } from '../auth/actor';
import {
  canManageStore,
  createForbiddenError,
  hasRole,
  resolveManicuristStoreId,
} from '../catalog/catalog.policy';
import { validationError } from '../catalog/catalog.validation';
import type { RenderedServiceListScope, RenderedServiceRecord } from './billing.types';

const BILLING_ACCESS_ROLES = [ROLE_ADMIN, ROLE_MANICURIST, ROLE_CLIENT] as const;

/**
 * Ensures the actor may read billing endpoints.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor has no billing-related role.
 */
export function assertBillingReadAccess(actor: AuthenticatedActor): void {
  const allowed = BILLING_ACCESS_ROLES.some((role) => hasRole(actor, role));

  if (!allowed) {
    throw createForbiddenError();
  }
}

/**
 * Ensures the actor may emit rendered services or register payments.
 *
 * Only admin and manicurist staff may write; client accounts are read-only.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor is not staff.
 */
export function assertBillingWriteAccess(actor: AuthenticatedActor): void {
  if (!hasRole(actor, ROLE_ADMIN) && !hasRole(actor, ROLE_MANICURIST)) {
    throw createForbiddenError();
  }
}

/**
 * Resolves the store assigned to a newly rendered service according to scope.
 *
 * @param actor - Authenticated actor.
 * @param requestedStoreId - Optional store identifier from the request.
 * @returns Store identifier to persist.
 * @throws HttpError 400 or 403 when the store cannot be resolved or accessed.
 */
export function resolveRenderedServiceCreateStoreId(
  actor: AuthenticatedActor,
  requestedStoreId?: number,
): number {
  assertBillingWriteAccess(actor);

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

/**
 * Checks whether an actor may read a specific rendered service.
 *
 * Admins have global access, manicurists are restricted to their store and
 * client accounts to their linked client records.
 *
 * @param actor - Authenticated actor.
 * @param record - Persisted rendered service record.
 * @returns True when access is allowed.
 */
export function canAccessRenderedService(
  actor: AuthenticatedActor,
  record: RenderedServiceRecord,
): boolean {
  if (hasRole(actor, ROLE_ADMIN)) {
    return true;
  }

  if (hasRole(actor, ROLE_MANICURIST) && actor.storeId === record.storeId) {
    return true;
  }

  return hasRole(actor, ROLE_CLIENT) && actor.clientIds.includes(record.clientId);
}

/**
 * Checks whether an actor may emit or register payments for a rendered service.
 *
 * @param actor - Authenticated actor.
 * @param record - Persisted rendered service record.
 * @returns True when the actor has staff access to the record store.
 */
export function canManageRenderedService(
  actor: AuthenticatedActor,
  record: RenderedServiceRecord,
): boolean {
  return canManageStore(actor, record.storeId);
}

/**
 * Masks internal notes for records whose store is not manageable by the actor.
 *
 * @param actor - Authenticated actor.
 * @param record - Persisted rendered service record or detail.
 * @returns Original record when the store is manageable, otherwise a copy with `notes: null`.
 */
export function sanitizeRenderedServiceForActor<T extends RenderedServiceRecord>(
  actor: AuthenticatedActor,
  record: T,
): T {
  if (canManageRenderedService(actor, record)) {
    return record;
  }

  return { ...record, notes: null } as T;
}

/**
 * Ensures the actor may search rendered service notes.
 *
 * Admins can always search. Manicurists can search only when their effective
 * scope is restricted to their own store (no union scope with client records
 * from other stores). Client-only actors and combined union scopes receive 403.
 *
 * @param actor - Authenticated actor.
 * @param scope - Resolved list scope.
 * @throws HttpError 403 when notes search is not allowed.
 */
export function assertCanSearchRenderedServiceNotes(
  actor: AuthenticatedActor,
  scope: RenderedServiceListScope,
): void {
  if (hasRole(actor, ROLE_ADMIN)) {
    return;
  }

  const canSearchOwnStoreOnly =
    hasRole(actor, ROLE_MANICURIST) && actor.storeId !== null && !scope.unionScope;

  if (!canSearchOwnStoreOnly) {
    throw createForbiddenError();
  }
}

/**
 * Resolves list filters enforced by the actor role and store scope.
 *
 * Manicurists requesting another store receive 403; clients requesting an
 * unlinked client identifier receive 403.
 *
 * @param actor - Authenticated actor.
 * @param requested - Optional store/client filters from the query string.
 * @returns Effective scope restrictions.
 */
export function resolveRenderedServiceListScope(
  actor: AuthenticatedActor,
  requested: { storeId?: number; clientId?: number },
): RenderedServiceListScope {
  assertBillingReadAccess(actor);

  if (hasRole(actor, ROLE_ADMIN)) {
    return {};
  }

  const isManicurist = hasRole(actor, ROLE_MANICURIST);
  const isClient = hasRole(actor, ROLE_CLIENT);

  if (isManicurist && (actor.storeId !== null || !isClient)) {
    const storeId = resolveManicuristStoreId(actor, requested.storeId);
    const includesClientScope =
      isClient && requested.storeId === undefined && actor.clientIds.length > 0;

    return includesClientScope
      ? { storeId, clientIds: actor.clientIds, unionScope: true }
      : { storeId };
  }

  if (requested.clientId !== undefined && !actor.clientIds.includes(requested.clientId)) {
    throw createForbiddenError();
  }

  return { clientIds: actor.clientIds };
}
