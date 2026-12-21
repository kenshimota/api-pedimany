import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface PaymentAttributes {
  id: number;
  renderedServiceId: number;
  amountCents: number;
  paymentMethodId: number;
  paidAt: Date;
}

export type PaymentCreationAttributes = Optional<PaymentAttributes, 'id'>;

/**
 * Sequelize model for the immutable `payments` ledger table.
 */
export class Payment
  extends Model<PaymentAttributes, PaymentCreationAttributes>
  implements PaymentAttributes
{
  declare id: number;
  declare renderedServiceId: number;
  declare amountCents: number;
  declare paymentMethodId: number;
  declare paidAt: Date;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `payments` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `payments` model.
 */
export function definePaymentModel(sequelize: Sequelize): ModelStatic<Payment> {
  return Payment.init(
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      renderedServiceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'rendered_service_id',
      },
      amountCents: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'amount_cents',
      },
      paymentMethodId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'payment_method_id',
      },
      paidAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'paid_at',
      },
    },
    {
      sequelize,
      tableName: 'payments',
      timestamps: true,
      underscored: true,
    },
  );
}
