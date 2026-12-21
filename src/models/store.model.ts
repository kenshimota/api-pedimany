import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';
import type { StoreVerificationStatus } from './store-verification-status.model';

export interface StoreAttributes {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  active: boolean;
  verificationStatusId: number;
  verifiedAt: Date | null;
  verifiedByUserId: number | null;
  verificationNotes: string | null;
}

export type StoreCreationAttributes = Optional<
  StoreAttributes,
  'id' | 'active' | 'verificationStatusId' | 'verifiedAt' | 'verifiedByUserId' | 'verificationNotes'
>;

/**
 * Sequelize model for the `stores` table.
 */
export class Store
  extends Model<StoreAttributes, StoreCreationAttributes>
  implements StoreAttributes
{
  declare id: number;
  declare name: string;
  declare address: string | null;
  declare phone: string | null;
  declare active: boolean;
  declare verificationStatusId: number;
  declare verifiedAt: Date | null;
  declare verifiedByUserId: number | null;
  declare verificationNotes: string | null;
  declare verificationStatus?: StoreVerificationStatus;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `stores` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `stores` model.
 */
export function defineStoreModel(sequelize: Sequelize): ModelStatic<Store> {
  return Store.init(
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      address: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      phone: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      verificationStatusId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'verification_status_id',
      },
      verifiedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'verified_at',
      },
      verifiedByUserId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'verified_by_user_id',
      },
      verificationNotes: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'verification_notes',
      },
    },
    {
      sequelize,
      tableName: 'stores',
      timestamps: true,
      underscored: true,
    },
  );
}
