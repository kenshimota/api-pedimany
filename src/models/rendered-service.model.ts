import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface RenderedServiceAttributes {
  id: number;
  storeId: number;
  appointmentId: number | null;
  clientId: number;
  serviceId: number;
  priceCents: number;
  paidAmountCents: number;
  paymentStatusId: number;
  issuedAt: Date;
  notes: string | null;
}

export type RenderedServiceCreationAttributes = Optional<
  RenderedServiceAttributes,
  'id' | 'appointmentId' | 'paidAmountCents' | 'notes'
>;

/**
 * Sequelize model for the `rendered_services` table.
 *
 * `priceCents` is an immutable snapshot of the charged price at issuance time.
 */
export class RenderedService
  extends Model<RenderedServiceAttributes, RenderedServiceCreationAttributes>
  implements RenderedServiceAttributes
{
  declare id: number;
  declare storeId: number;
  declare appointmentId: number | null;
  declare clientId: number;
  declare serviceId: number;
  declare priceCents: number;
  declare paidAmountCents: number;
  declare paymentStatusId: number;
  declare issuedAt: Date;
  declare notes: string | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `rendered_services` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `rendered_services` model.
 */
export function defineRenderedServiceModel(sequelize: Sequelize): ModelStatic<RenderedService> {
  return RenderedService.init(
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
      appointmentId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'appointment_id',
      },
      clientId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'client_id',
      },
      serviceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'service_id',
      },
      priceCents: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'price_cents',
      },
      paidAmountCents: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        field: 'paid_amount_cents',
      },
      paymentStatusId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'payment_status_id',
      },
      issuedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'issued_at',
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: 'rendered_services',
      timestamps: true,
      underscored: true,
    },
  );
}
