import type { ModelStatic } from 'sequelize';
import { ROLE_MANICURIST } from '../auth/actor';
import type { Role } from '../models/role.model';
import type { UserRole } from '../models/user-role.model';
import type { User } from '../models/user.model';
import type { ManicuristDirectory } from './manicurist.directory';

export interface SequelizeManicuristDirectoryModels {
  User: ModelStatic<User>;
  Role: ModelStatic<Role>;
  UserRole: ModelStatic<UserRole>;
}

/**
 * Sequelize implementation of the manicurist directory.
 *
 * Validates active users with the `manicurist` role assigned to the requested
 * store. Combined roles such as `admin` + `manicurist` are supported.
 */
export class SequelizeManicuristDirectory implements ManicuristDirectory {
  /**
   * Creates a directory backed by user, role and user role models.
   *
   * @param models - User, role and user role models.
   */
  public constructor(private readonly models: SequelizeManicuristDirectoryModels) {}

  /**
   * Checks whether a user is an active manicurist assigned to a store.
   *
   * @param userId - Candidate manicurist user identifier.
   * @param storeId - Store of the appointment.
   * @returns True when the user is an active manicurist of that store.
   */
  public async isManicuristInStore(userId: number, storeId: number): Promise<boolean> {
    const user = await this.models.User.findOne({
      where: { id: userId, storeId, active: true },
      attributes: ['id'],
    });

    if (!user) {
      return false;
    }

    const role = await this.models.Role.findOne({
      where: { name: ROLE_MANICURIST },
      attributes: ['id'],
    });

    if (!role) {
      return false;
    }

    const link = await this.models.UserRole.findOne({
      where: { userId, roleId: role.id },
      attributes: ['id'],
    });

    return link !== null;
  }
}
