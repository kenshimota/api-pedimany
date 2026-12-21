import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface PaymentStatusAttributes {
  id: number;
  name: string;
}

export type PaymentStatusCreationAttributes = Optional<PaymentStatusAttributes, 'id'>;

/**
 * Sequelize model for the `payment_statuses` lookup table.
 */
export class PaymentStatus
  extends Model<PaymentStatusAttributes, PaymentStatusCreationAttributes>
  implements PaymentStatusAttributes
{
  declare id: number;
  declare name: string;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `payment_statuses` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `payment_statuses` model.
 */
export function definePaymentStatusModel(sequelize: Sequelize): ModelStatic<PaymentStatus> {
  return PaymentStatus.init(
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
      tableName: 'payment_statuses',
      timestamps: true,
      underscored: true,
    },
  );
}
