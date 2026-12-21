import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface StoreVerificationEventAttributes {
  id: number;
  storeId: number;
  verificationStatusId: number;
  changedByUserId: number;
  notes: string | null;
}

export type StoreVerificationEventCreationAttributes = Optional<
  StoreVerificationEventAttributes,
  'id' | 'notes'
> & { createdAt?: Date };

/**
 * Sequelize model for the insert-only `store_verification_events` audit table.
 */
export class StoreVerificationEvent
  extends Model<StoreVerificationEventAttributes, StoreVerificationEventCreationAttributes>
  implements StoreVerificationEventAttributes
{
  declare id: number;
  declare storeId: number;
  declare verificationStatusId: number;
  declare changedByUserId: number;
  declare notes: string | null;
  declare createdAt: Date;
}

/**
 * Defines the `store_verification_events` model.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `store_verification_events` model.
 */
export function defineStoreVerificationEventModel(
  sequelize: Sequelize,
): ModelStatic<StoreVerificationEvent> {
  return StoreVerificationEvent.init(
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      storeId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'store_id',
      },
      verificationStatusId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'verification_status_id',
      },
      changedByUserId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'changed_by_user_id',
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: 'store_verification_events',
      timestamps: true,
      createdAt: true,
      updatedAt: false,
      underscored: true,
    },
  );
}
