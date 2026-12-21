import { ROLE_CLIENT, type AuthenticatedActor } from '../auth/actor';
import {
  assertCatalogReadAccess,
  createForbiddenError,
  hasRole,
  isStaffActor,
} from './catalog.policy';
import type { ServiceCategoryRecord } from './category.types';

/**
 * Resolves the active filter for category listings according to role scope.
 *
 * Clients only see active categories; staff may request inactive ones.
 *
 * @param actor - Authenticated actor.
 * @param requestedActive - Optional active filter from the query string.
 * @returns Effective active filter, defaulting to active categories.
 * @throws HttpError 403 when a client requests inactive categories.
 */
export function resolveCategoryListActive(
  actor: AuthenticatedActor,
  requestedActive?: boolean,
): boolean {
  assertCatalogReadAccess(actor);

  if (requestedActive === false && !isStaffActor(actor)) {
    throw createForbiddenError();
  }

  return requestedActive ?? true;
}

/**
 * Checks whether an actor may read a specific category record.
 *
 * Staff can read active and inactive categories; clients only active ones.
 *
 * @param actor - Authenticated actor.
 * @param category - Persisted category record.
 * @returns True when access is allowed.
 */
export function canAccessCategory(
  actor: AuthenticatedActor,
  category: ServiceCategoryRecord,
): boolean {
  if (isStaffActor(actor)) {
    return true;
  }

  return hasRole(actor, ROLE_CLIENT) && category.active;
}
