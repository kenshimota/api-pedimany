import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface UserAttributes {
  id: number;
  storeId: number | null;
  fullName: string;
  email: string;
  passwordHash: string;
  active: boolean;
}

export type UserCreationAttributes = Optional<UserAttributes, 'id' | 'storeId' | 'active'>;

/**
 * Sequelize model for the `users` table.
 *
 * Roles and client links are stored in `user_roles` and `user_clients`; there
 * is no `role_id` or `client_id` column on this table.
 */
export class User extends Model<UserAttributes, UserCreationAttributes> implements UserAttributes {
  declare id: number;
  declare storeId: number | null;
  declare fullName: string;
  declare email: string;
  declare passwordHash: string;
  declare active: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `users` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `users` model.
 */
export function defineUserModel(sequelize: Sequelize): ModelStatic<User> {
  return User.init(
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      storeId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'store_id',
      },
      fullName: {
        type: DataTypes.STRING(150),
        allowNull: false,
        field: 'full_name',
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true,
      },
      passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'password_hash',
      },
      active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      tableName: 'users',
      timestamps: true,
      underscored: true,
    },
  );
}
