import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface PaymentMethodAttributes {
  id: number;
  name: string;
}

export type PaymentMethodCreationAttributes = Optional<PaymentMethodAttributes, 'id'>;

/**
 * Sequelize model for the `payment_methods` lookup table.
 */
export class PaymentMethod
  extends Model<PaymentMethodAttributes, PaymentMethodCreationAttributes>
  implements PaymentMethodAttributes
{
  declare id: number;
  declare name: string;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `payment_methods` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `payment_methods` model.
 */
export function definePaymentMethodModel(sequelize: Sequelize): ModelStatic<PaymentMethod> {
  return PaymentMethod.init(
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
      tableName: 'payment_methods',
      timestamps: true,
      underscored: true,
    },
  );
}
