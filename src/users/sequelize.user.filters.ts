import { Op, type ModelStatic, type WhereOptions } from 'sequelize';
import { ROLE_SUPER_ADMIN } from '../auth/actor';
import { escapeLikePattern } from '../catalog/sequelize.catalog.filters';
import type { Role } from '../models/role.model';
import type { UserRole } from '../models/user-role.model';
import type { User } from '../models/user.model';
import type { UserListQuery } from './user.types';

export interface SequelizeUserFilterModels {
  User: ModelStatic<User>;
  Role: ModelStatic<Role>;
  UserRole: ModelStatic<UserRole>;
}

/**
 * Finds the identifiers of users holding a given role name.
 *
 * @param models - User, role and user role models.
 * @param roleName - Role name to match.
 * @returns Matching user identifiers; empty when the role is not seeded.
 */
async function findUserIdsByRole(
  models: SequelizeUserFilterModels,
  roleName: string,
): Promise<number[]> {
  const role = await models.Role.findOne({ where: { name: roleName } });

  if (!role) {
    return [];
  }

  const links = await models.UserRole.findAll({
    where: { roleId: role.id },
    attributes: ['userId'],
  });

  return links.map((link) => link.userId);
}

/**
 * Builds the Sequelize where clause for admin user list filters.
 *
 * Returns null when a role filter cannot match any user.
 *
 * @param models - User, role and user role models.
 * @param query - Search, role, store, active and exclusion filters.
 * @returns Where options, or null when no row can match.
 */
export async function buildUserListWhere(
  models: SequelizeUserFilterModels,
  query: UserListQuery,
): Promise<WhereOptions | null> {
  const conditions: WhereOptions[] = [];

  if (query.active !== undefined) {
    conditions.push({ active: query.active });
  }
  if (query.storeId !== undefined) {
    conditions.push({ storeId: query.storeId });
  }
  if (query.search) {
    const pattern = `%${escapeLikePattern(query.search)}%`;
    conditions.push({
      [Op.or]: [{ fullName: { [Op.iLike]: pattern } }, { email: { [Op.iLike]: pattern } }],
    });
  }
  if (query.role) {
    const ids = await findUserIdsByRole(models, query.role);

    if (ids.length === 0) {
      return null;
    }
    conditions.push({ id: { [Op.in]: ids } });
  }
  if (query.excludeSuperAdmin) {
    const hiddenIds = await findUserIdsByRole(models, ROLE_SUPER_ADMIN);

    if (hiddenIds.length > 0) {
      conditions.push({ id: { [Op.notIn]: hiddenIds } });
    }
  }

  if (conditions.length === 0) {
    return {};
  }

  if (conditions.length === 1) {
    return conditions[0] as WhereOptions;
  }

  return { [Op.and]: conditions } as WhereOptions;
}
