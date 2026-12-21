import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface ServiceAttributes {
  id: number;
  storeId: number;
  categoryId: number;
  name: string;
  description: string | null;
  priceCents: number;
  durationMinutes: number;
  active: boolean;
}

export type ServiceCreationAttributes = Optional<
  ServiceAttributes,
  'id' | 'description' | 'active'
>;

/**
 * Sequelize model for the `services` catalog table.
 */
export class Service
  extends Model<ServiceAttributes, ServiceCreationAttributes>
  implements ServiceAttributes
{
  declare id: number;
  declare storeId: number;
  declare categoryId: number;
  declare name: string;
  declare description: string | null;
  declare priceCents: number;
  declare durationMinutes: number;
  declare active: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `services` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `services` model.
 */
export function defineServiceModel(sequelize: Sequelize): ModelStatic<Service> {
  return Service.init(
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
      categoryId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'category_id',
      },
      name: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      priceCents: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'price_cents',
      },
      durationMinutes: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'duration_minutes',
      },
      active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      tableName: 'services',
      timestamps: true,
      underscored: true,
    },
  );
}
