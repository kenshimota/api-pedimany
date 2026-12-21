import { ROLE_SUPER_ADMIN, type AuthenticatedActor } from '../auth/actor';
import { createForbiddenError, hasRole } from '../catalog/catalog.policy';

/**
 * Ensures the authenticated actor is an active platform super administrator.
 *
 * Active state is enforced by the authentication middleware; only the platform
 * role is checked here. Every failure uses the generic forbidden response.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor lacks the super_admin role.
 */
export function assertSuperAdminAccess(actor: AuthenticatedActor): void {
  if (!hasRole(actor, ROLE_SUPER_ADMIN)) {
    throw createForbiddenError();
  }
}
