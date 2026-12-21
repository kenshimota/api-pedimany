import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface AppointmentStatusAttributes {
  id: number;
  name: string;
}

export type AppointmentStatusCreationAttributes = Optional<AppointmentStatusAttributes, 'id'>;

/**
 * Sequelize model for the `appointment_statuses` lookup table.
 */
export class AppointmentStatus
  extends Model<AppointmentStatusAttributes, AppointmentStatusCreationAttributes>
  implements AppointmentStatusAttributes
{
  declare id: number;
  declare name: string;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `appointment_statuses` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `appointment_statuses` model.
 */
export function defineAppointmentStatusModel(sequelize: Sequelize): ModelStatic<AppointmentStatus> {
  return AppointmentStatus.init(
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
      tableName: 'appointment_statuses',
      timestamps: true,
      underscored: true,
    },
  );
}
