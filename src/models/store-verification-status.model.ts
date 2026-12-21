import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface StoreVerificationStatusAttributes {
  id: number;
  name: string;
}

export type StoreVerificationStatusCreationAttributes = Optional<
  StoreVerificationStatusAttributes,
  'id'
>;

/**
 * Sequelize model for the `store_verification_statuses` lookup table.
 */
export class StoreVerificationStatus
  extends Model<StoreVerificationStatusAttributes, StoreVerificationStatusCreationAttributes>
  implements StoreVerificationStatusAttributes
{
  declare id: number;
  declare name: string;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `store_verification_statuses` model.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `store_verification_statuses` model.
 */
export function defineStoreVerificationStatusModel(
  sequelize: Sequelize,
): ModelStatic<StoreVerificationStatus> {
  return StoreVerificationStatus.init(
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
      },
    },
    {
      sequelize,
      tableName: 'store_verification_statuses',
      timestamps: true,
      underscored: true,
    },
  );
}
