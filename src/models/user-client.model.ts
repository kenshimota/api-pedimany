import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface UserClientAttributes {
  id: number;
  userId: number;
  clientId: number;
}

export type UserClientCreationAttributes = Optional<UserClientAttributes, 'id'>;

/**
 * Sequelize model for the `user_clients` link table.
 *
 * The foreign key from `user_id` to `users(id)` is added by issue #6 once the
 * `users` table exists.
 */
export class UserClient
  extends Model<UserClientAttributes, UserClientCreationAttributes>
  implements UserClientAttributes
{
  declare id: number;
  declare userId: number;
  declare clientId: number;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `user_clients` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `user_clients` model.
 */
export function defineUserClientModel(sequelize: Sequelize): ModelStatic<UserClient> {
  return UserClient.init(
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
      clientId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'client_id',
      },
    },
    {
      sequelize,
      tableName: 'user_clients',
      timestamps: true,
      underscored: true,
    },
  );
}
