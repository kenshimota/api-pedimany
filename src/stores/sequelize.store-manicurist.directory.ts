import { Op, type ModelStatic } from 'sequelize';
import { ROLE_MANICURIST } from '../auth/actor';
import type { Role } from '../models/role.model';
import type { UserRole } from '../models/user-role.model';
import type { User } from '../models/user.model';
import type { StoreManicuristDirectory } from './store-manicurist.directory';
import type { StoreManicuristSummary } from './store.types';

export interface SequelizeStoreManicuristDirectoryModels {
  User: ModelStatic<User>;
  Role: ModelStatic<Role>;
  UserRole: ModelStatic<UserRole>;
}

/**
 * Sequelize implementation of the store manicurist directory.
 *
 * Lists active users holding the `manicurist` role assigned to the store,
 * including combined `admin` + `manicurist` accounts.
 */
export class SequelizeStoreManicuristDirectory implements StoreManicuristDirectory {
  /**
   * Creates a directory backed by user, role and user role models.
   *
   * @param models - User, role and user role models.
   */
  public constructor(private readonly models: SequelizeStoreManicuristDirectoryModels) {}

  /**
   * Lists active manicurists assigned to a store ordered by name.
   *
   * @param storeId - Store identifier.
   * @returns Active manicurist summaries for that store only.
   */
  public async listActiveByStore(storeId: number): Promise<StoreManicuristSummary[]> {
    const role = await this.models.Role.findOne({
      where: { name: ROLE_MANICURIST },
      attributes: ['id'],
    });

    if (!role) {
      return [];
    }

    const links = await this.models.UserRole.findAll({
      where: { roleId: role.id },
      attributes: ['userId'],
    });
    const userIds = links.map((link) => link.userId);

    if (userIds.length === 0) {
      return [];
    }

    const users = await this.models.User.findAll({
      where: { id: { [Op.in]: userIds }, storeId, active: true },
      attributes: ['id', 'fullName'],
      order: [
        ['fullName', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return users.map((user) => ({ id: user.id, fullName: user.fullName }));
  }
}
