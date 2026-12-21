import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface ServiceCategoryAttributes {
  id: number;
  name: string;
  active: boolean;
}

export type ServiceCategoryCreationAttributes = Optional<
  ServiceCategoryAttributes,
  'id' | 'active'
>;

/**
 * Sequelize model for the `service_categories` table.
 */
export class ServiceCategory
  extends Model<ServiceCategoryAttributes, ServiceCategoryCreationAttributes>
  implements ServiceCategoryAttributes
{
  declare id: number;
  declare name: string;
  declare active: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `service_categories` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `service_categories` model.
 */
export function defineServiceCategoryModel(sequelize: Sequelize): ModelStatic<ServiceCategory> {
  return ServiceCategory.init(
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
      },
      active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      tableName: 'service_categories',
      timestamps: true,
      underscored: true,
    },
  );
}
