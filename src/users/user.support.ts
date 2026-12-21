import type {
  LinkedClientRecord,
  UserClientLinkView,
  UserDetailView,
  UserRecord,
  UserView,
} from './user.types';

/**
 * Converts a user record into the public admin view without credentials.
 *
 * @param record - Persisted user record.
 * @returns Public user view including role names.
 */
export function toUserView(record: UserRecord): UserView {
  return {
    id: record.id,
    storeId: record.storeId,
    fullName: record.fullName,
    email: record.email,
    active: record.active,
    roles: [...record.roles],
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/**
 * Maps linked client records into compact user_clients link views.
 *
 * @param links - Linked client records.
 * @returns Link views with link, client and store identifiers.
 */
export function toUserClientLinks(links: readonly LinkedClientRecord[]): UserClientLinkView[] {
  return links.map((link) => ({
    id: link.id,
    clientId: link.clientId,
    storeId: link.storeId,
  }));
}

/**
 * Converts a user record and its links into a safe admin detail view.
 *
 * @param record - Persisted user record.
 * @param links - Linked client records.
 * @returns Detail view without credentials.
 */
export function toUserDetailView(
  record: UserRecord,
  links: readonly LinkedClientRecord[],
): UserDetailView {
  return { ...toUserView(record), userClients: toUserClientLinks(links) };
}
