import { ROLE_ADMIN, ROLE_CLIENT, ROLE_MANICURIST, type AuthenticatedActor } from '../auth/actor';
import { createForbiddenError, hasRole } from '../catalog/catalog.policy';

const STORE_ACCESS_ROLES = [ROLE_ADMIN, ROLE_MANICURIST, ROLE_CLIENT] as const;

/**
 * Ensures the actor can read store listings and details.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor has no store-related role.
 */
export function assertStoreReadAccess(actor: AuthenticatedActor): void {
  const allowed = STORE_ACCESS_ROLES.some((role) => hasRole(actor, role));

  if (!allowed) {
    throw createForbiddenError();
  }
}

/**
 * Ensures the actor can create, update or deactivate stores.
 *
 * Store management is restricted to the `admin` role. Consistent with the
 * rest of the API, an `admin` actor is global even when `actor.storeId` is
 * set; that field is only a default for store-scoped operations.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor is not an admin.
 */
export function assertStoreAdminAccess(actor: AuthenticatedActor): void {
  if (!hasRole(actor, ROLE_ADMIN)) {
    throw createForbiddenError();
  }
}

/**
 * Checks whether the actor has global admin access to stores.
 *
 * @param actor - Authenticated actor.
 * @returns True when the actor is an admin.
 */
export function isStoreAdmin(actor: AuthenticatedActor): boolean {
  return hasRole(actor, ROLE_ADMIN);
}

/**
 * Resolves the active filter enforced by the actor role scope.
 *
 * Admins may query active and inactive stores. Other roles can only see
 * active stores and requesting inactive ones returns 403.
 *
 * @param actor - Authenticated actor.
 * @param requestedActive - Optional active filter from the query string.
 * @returns Effective active filter.
 * @throws HttpError 403 when a non-admin requests inactive stores.
 */
export function resolveStoreListActive(
  actor: AuthenticatedActor,
  requestedActive?: boolean,
): boolean | undefined {
  assertStoreReadAccess(actor);

  if (isStoreAdmin(actor)) {
    return requestedActive;
  }

  if (requestedActive === false) {
    throw createForbiddenError();
  }

  return true;
}
