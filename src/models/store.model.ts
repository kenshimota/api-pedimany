import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface StoreAttributes {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  active: boolean;
}

export type StoreCreationAttributes = Optional<StoreAttributes, 'id' | 'active'>;

/**
 * Sequelize model for the `stores` table.
 */
export class Store
  extends Model<StoreAttributes, StoreCreationAttributes>
  implements StoreAttributes
{
  declare id: number;
  declare name: string;
  declare address: string | null;
  declare phone: string | null;
  declare active: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `stores` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `stores` model.
 */
export function defineStoreModel(sequelize: Sequelize): ModelStatic<Store> {
  return Store.init(
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      address: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      phone: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      tableName: 'stores',
      timestamps: true,
      underscored: true,
    },
  );
}
