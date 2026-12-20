import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface ClientAttributes {
  id: number;
  storeId: number;
  fullName: string;
  phone: string;
  email: string | null;
  notes: string | null;
  active: boolean;
}

export type ClientCreationAttributes = Optional<ClientAttributes, 'id' | 'active'>;

/**
 * Sequelize model for the `clients` table.
 */
export class Client
  extends Model<ClientAttributes, ClientCreationAttributes>
  implements ClientAttributes
{
  declare id: number;
  declare storeId: number;
  declare fullName: string;
  declare phone: string;
  declare email: string | null;
  declare notes: string | null;
  declare active: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `clients` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `clients` model.
 */
export function defineClientModel(sequelize: Sequelize): ModelStatic<Client> {
  return Client.init(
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
      fullName: {
        type: DataTypes.STRING(150),
        allowNull: false,
        field: 'full_name',
      },
      phone: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: true,
      },
      notes: {
        type: DataTypes.TEXT,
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
      tableName: 'clients',
      timestamps: true,
      underscored: true,
    },
  );
}
