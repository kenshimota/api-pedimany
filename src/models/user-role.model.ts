import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface UserRoleAttributes {
  id: number;
  userId: number;
  roleId: number;
}

export type UserRoleCreationAttributes = Optional<UserRoleAttributes, 'id'>;

/**
 * Sequelize model for the `user_roles` link table.
 */
export class UserRole
  extends Model<UserRoleAttributes, UserRoleCreationAttributes>
  implements UserRoleAttributes
{
  declare id: number;
  declare userId: number;
  declare roleId: number;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `user_roles` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `user_roles` model.
 */
export function defineUserRoleModel(sequelize: Sequelize): ModelStatic<UserRole> {
  return UserRole.init(
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'user_id',
      },
      roleId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'role_id',
      },
    },
    {
      sequelize,
      tableName: 'user_roles',
      timestamps: true,
      underscored: true,
    },
  );
}
