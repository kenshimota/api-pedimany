import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface UserSessionAttributes {
  id: number;
  userId: number;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export type UserSessionCreationAttributes = Optional<UserSessionAttributes, 'id' | 'revokedAt'>;

/**
 * Sequelize model for opaque bearer token sessions.
 *
 * Only the SHA-256 hash of each token is persisted.
 */
export class UserSession
  extends Model<UserSessionAttributes, UserSessionCreationAttributes>
  implements UserSessionAttributes
{
  declare id: number;
  declare userId: number;
  declare tokenHash: string;
  declare expiresAt: Date;
  declare revokedAt: Date | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `user_sessions` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `user_sessions` model.
 */
export function defineUserSessionModel(sequelize: Sequelize): ModelStatic<UserSession> {
  return UserSession.init(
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
      tokenHash: {
        type: DataTypes.STRING(64),
        allowNull: false,
        field: 'token_hash',
        unique: true,
      },
      expiresAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'expires_at',
      },
      revokedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'revoked_at',
      },
    },
    {
      sequelize,
      tableName: 'user_sessions',
      timestamps: true,
      underscored: true,
    },
  );
}
