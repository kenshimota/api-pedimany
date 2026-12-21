import { Op, type ModelStatic, type Sequelize, type Transaction } from 'sequelize';
import type { Role } from '../models/role.model';
import type { UserClient } from '../models/user-client.model';
import type { UserRole } from '../models/user-role.model';
import type { User } from '../models/user.model';
import { InvalidUserRoleError } from './user.repository';
import type { UserRecord } from './user.types';
import {
  extractClientIds,
  extractRoleNames,
  toUserRecord,
  type UserRoleWithRole,
} from './sequelize.user.mapper';

export interface UserModelSet {
  User: ModelStatic<User>;
  Role: ModelStatic<Role>;
  UserRole: ModelStatic<UserRole>;
  UserClient: ModelStatic<UserClient>;
}

/**
 * Resolves the Sequelize instance bound to the user model.
 *
 * @param models - User model set.
 * @returns Bound Sequelize instance.
 */
export function requireUserSequelize(models: UserModelSet): Sequelize {
  const sequelize = models.User.sequelize;

  if (!sequelize) {
    throw new Error('User model is not bound to a Sequelize instance');
  }

  return sequelize;
}

/**
 * Resolves role instances by name or throws when a role is unknown.
 *
 * @param models - User model set.
 * @param names - Requested role names.
 * @param transaction - Active transaction.
 * @returns Resolved role instances.
 */
export async function resolveRoleInstances(
  models: UserModelSet,
  names: readonly string[],
  transaction: Transaction,
): Promise<Role[]> {
  const uniqueNames = [...new Set(names)];
  const roles = await models.Role.findAll({
    where: { name: { [Op.in]: uniqueNames } },
    transaction,
  });

  if (roles.length !== uniqueNames.length) {
    const found = new Set(roles.map((role) => role.name));
    const missing = uniqueNames.find((name) => !found.has(name)) ?? 'unknown';
    throw new InvalidUserRoleError(missing);
  }

  return roles;
}

/**
 * Replaces the role links of a user inside a transaction.
 *
 * @param models - User model set.
 * @param userId - User identifier.
 * @param roles - Role instances to assign.
 * @param transaction - Active transaction.
 */
export async function replaceUserRoles(
  models: UserModelSet,
  userId: number,
  roles: readonly Role[],
  transaction: Transaction,
): Promise<void> {
  await models.UserRole.destroy({ where: { userId }, transaction });
  await models.UserRole.bulkCreate(
    roles.map((role) => ({ userId, roleId: role.id })),
    { transaction },
  );
}

/**
 * Replaces the client links of a user inside a transaction.
 *
 * @param models - User model set.
 * @param userId - User identifier.
 * @param clientIds - Client identifiers to link.
 * @param transaction - Active transaction.
 */
export async function replaceUserClientLinks(
  models: UserModelSet,
  userId: number,
  clientIds: readonly number[],
  transaction: Transaction,
): Promise<void> {
  await models.UserClient.destroy({ where: { userId }, transaction });

  if (clientIds.length > 0) {
    await models.UserClient.bulkCreate(
      clientIds.map((clientId) => ({ userId, clientId })),
      { transaction },
    );
  }
}

/**
 * Composes role and client link data for a set of user instances.
 *
 * @param models - User model set.
 * @param users - User instances.
 * @param transaction - Optional active transaction.
 * @returns Plain user records in the same order.
 */
export async function composeUserRecords(
  models: UserModelSet,
  users: readonly User[],
  transaction?: Transaction,
): Promise<UserRecord[]> {
  if (users.length === 0) {
    return [];
  }

  const ids = users.map((user) => user.id);
  const roleLinks = (await models.UserRole.findAll({
    where: { userId: { [Op.in]: ids } },
    include: [{ model: models.Role, as: 'role' }],
    transaction,
  })) as UserRoleWithRole[];
  const clientLinks = await models.UserClient.findAll({
    where: { userId: { [Op.in]: ids } },
    transaction,
  });

  return users.map((user) => {
    const roles = extractRoleNames(roleLinks.filter((link) => link.userId === user.id));
    const clients = clientLinks.filter((link) => link.userId === user.id);
    return toUserRecord(user, roles, extractClientIds(clients));
  });
}

/**
 * Loads a user record by identifier, optionally inside a transaction.
 *
 * @param models - User model set.
 * @param id - User identifier.
 * @param transaction - Optional active transaction.
 * @returns User record or null when absent.
 */
export async function findUserRecordById(
  models: UserModelSet,
  id: number,
  transaction?: Transaction,
): Promise<UserRecord | null> {
  const user = await models.User.findByPk(id, { transaction });
  return user ? ((await composeUserRecords(models, [user], transaction))[0] ?? null) : null;
}

/**
 * Applies mutable user columns to an existing instance.
 *
 * @param user - User model instance.
 * @param fields - Column values to update.
 * @param transaction - Active transaction.
 */
export async function applyUserColumns(
  user: User,
  fields: Partial<{
    storeId: number | null;
    fullName: string;
    email: string;
    passwordHash: string;
  }>,
  transaction: Transaction,
): Promise<void> {
  if (Object.keys(fields).length > 0) {
    await user.update(fields, { transaction });
  }
}
