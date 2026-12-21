import type { LinkedClientRecord, UserRecord } from '../users/user.types';
import type { AuthProfile } from './auth.types';

/**
 * Converts a persisted user record and its client links into a safe profile.
 *
 * Password hashes are never included; `store_id` is returned as a snake_case
 * alias alongside `storeId` for client compatibility.
 *
 * @param user - Persisted user record.
 * @param links - Linked client records owned by the user.
 * @returns Safe authentication profile.
 */
export function toAuthProfile(user: UserRecord, links: readonly LinkedClientRecord[]): AuthProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    active: user.active,
    roles: [...user.roles],
    storeId: user.storeId,
    store_id: user.storeId,
    userClients: links.map((link) => ({
      id: link.id,
      clientId: link.clientId,
      storeId: link.storeId,
    })),
  };
}
