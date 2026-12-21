import { ROLE_ADMIN, ROLE_CLIENT, ROLE_MANICURIST, type AuthenticatedActor } from '../auth/actor';
import {
  assertCatalogReadAccess,
  canManageStore,
  createForbiddenError,
  hasRole,
  resolveManicuristStoreId,
} from './catalog.policy';
import type { ServiceRecord } from './service.types';

export interface ServiceListScope {
  storeId?: number;
  active: boolean;
}

/**
 * Resolves store and active filters enforced by the actor role and store scope.
 *
 * Services default to active-only listings. Staff can request inactive ones;
 * client accounts can only see active services and may filter by store.
 *
 * @param actor - Authenticated actor.
 * @param requestedStoreId - Optional store filter from the query string.
 * @param requestedActive - Optional active filter from the query string.
 * @returns Effective store and active filters.
 * @throws HttpError 403 when the scope is not allowed.
 */
export function resolveServiceListScope(
  actor: AuthenticatedActor,
  requestedStoreId?: number,
  requestedActive?: boolean,
): ServiceListScope {
  assertCatalogReadAccess(actor);

  if (hasRole(actor, ROLE_ADMIN)) {
    return { storeId: requestedStoreId, active: requestedActive ?? true };
  }

  const isManicurist = hasRole(actor, ROLE_MANICURIST);
  const isClient = hasRole(actor, ROLE_CLIENT);

  if (isManicurist && (actor.storeId !== null || !isClient)) {
    return {
      storeId: resolveManicuristStoreId(actor, requestedStoreId),
      active: requestedActive ?? true,
    };
  }

  if (requestedActive === false) {
    throw createForbiddenError();
  }

  return { storeId: requestedStoreId, active: true };
}

/**
 * Checks whether an actor may read a specific service.
 *
 * Staff can read active and inactive services in their scope; clients only
 * active services.
 *
 * @param actor - Authenticated actor.
 * @param service - Persisted service record.
 * @returns True when access is allowed.
 */
export function canAccessService(actor: AuthenticatedActor, service: ServiceRecord): boolean {
  if (canManageStore(actor, service.storeId)) {
    return true;
  }

  return hasRole(actor, ROLE_CLIENT) && service.active;
}

/**
 * Checks whether an actor may update or deactivate a service record.
 *
 * @param actor - Authenticated actor.
 * @param service - Persisted service record.
 * @returns True when the actor has staff access to the service store.
 */
export function canManageService(actor: AuthenticatedActor, service: ServiceRecord): boolean {
  return canManageStore(actor, service.storeId);
}
