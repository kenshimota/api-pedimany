import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface AppointmentAttributes {
  id: number;
  storeId: number;
  clientId: number;
  serviceId: number;
  manicuristId: number;
  requestedByUserId: number;
  statusId: number;
  approvedAt: Date | null;
  approvedByUserId: number | null;
  startsAt: Date;
  endsAt: Date;
  notes: string | null;
}

export type AppointmentCreationAttributes = Optional<
  AppointmentAttributes,
  'id' | 'approvedAt' | 'approvedByUserId' | 'notes'
>;

/**
 * Sequelize model for the `appointments` table.
 *
 * The user identifier columns have no foreign key to `users` until issue #6
 * creates that table.
 */
export class Appointment
  extends Model<AppointmentAttributes, AppointmentCreationAttributes>
  implements AppointmentAttributes
{
  declare id: number;
  declare storeId: number;
  declare clientId: number;
  declare serviceId: number;
  declare manicuristId: number;
  declare requestedByUserId: number;
  declare statusId: number;
  declare approvedAt: Date | null;
  declare approvedByUserId: number | null;
  declare startsAt: Date;
  declare endsAt: Date;
  declare notes: string | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `appointments` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `appointments` model.
 */
export function defineAppointmentModel(sequelize: Sequelize): ModelStatic<Appointment> {
  return Appointment.init(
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
      manicuristId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'manicurist_id',
      },
      requestedByUserId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'requested_by_user_id',
      },
      statusId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'status_id',
      },
      approvedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'approved_at',
      },
      approvedByUserId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'approved_by_user_id',
      },
      startsAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'starts_at',
      },
      endsAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'ends_at',
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: 'appointments',
      timestamps: true,
      underscored: true,
    },
  );
}
