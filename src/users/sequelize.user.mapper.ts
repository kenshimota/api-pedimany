import type { Client } from '../models/client.model';
import type { Role } from '../models/role.model';
import type { UserClient } from '../models/user-client.model';
import type { UserRole } from '../models/user-role.model';
import type { User } from '../models/user.model';
import type { LinkedClientRecord, UserRecord } from './user.types';

export type UserRoleWithRole = UserRole & { role?: Role };
export type UserClientWithClient = UserClient & { client?: Client };

/**
 * Builds a plain user record from a Sequelize user instance and its links.
 *
 * @param instance - Persisted Sequelize user.
 * @param roles - Role names loaded from user_roles.
 * @param clientIds - Linked client identifiers loaded from user_clients.
 * @returns Plain user record including credentials for internal use.
 */
export function toUserRecord(
  instance: User,
  roles: readonly string[],
  clientIds: readonly number[],
): UserRecord {
  return {
    id: instance.id,
    storeId: instance.storeId,
    fullName: instance.fullName,
    email: instance.email,
    passwordHash: instance.passwordHash,
    active: instance.active,
    roles: [...roles],
    clientIds: [...clientIds],
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Extracts sorted unique role names from user role link rows.
 *
 * @param links - User role rows with their role association loaded.
 * @returns Sorted role names.
 */
export function extractRoleNames(links: readonly UserRoleWithRole[]): string[] {
  const names = links.map((link) => link.role?.name).filter((name): name is string => !!name);
  return [...new Set(names)].sort();
}

/**
 * Extracts unique client identifiers from user client link rows.
 *
 * @param links - User client link rows.
 * @returns Client identifiers.
 */
export function extractClientIds(links: readonly UserClient[]): number[] {
  return [...new Set(links.map((link) => link.clientId))].sort((left, right) => left - right);
}

/**
 * Converts a user client link with loaded client into a linked client record.
 *
 * @param link - Link row with its client association loaded.
 * @returns Linked client record without internal notes.
 */
export function toLinkedClientRecord(link: UserClientWithClient): LinkedClientRecord {
  if (!link.client) {
    throw new Error('Client association was not loaded for user_clients link');
  }

  return {
    id: link.id,
    clientId: link.clientId,
    storeId: link.client.storeId,
    fullName: link.client.fullName,
    email: link.client.email,
    phone: link.client.phone,
    active: link.client.active,
  };
}
