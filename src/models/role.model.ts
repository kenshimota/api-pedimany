import { DataTypes, Model, type ModelStatic, type Optional, type Sequelize } from 'sequelize';

export interface RoleAttributes {
  id: number;
  name: string;
}

export type RoleCreationAttributes = Optional<RoleAttributes, 'id'>;

/**
 * Sequelize model for the `roles` catalog table.
 */
export class Role extends Model<RoleAttributes, RoleCreationAttributes> implements RoleAttributes {
  declare id: number;
  declare name: string;
  declare createdAt: Date;
  declare updatedAt: Date;
}

/**
 * Defines the `roles` model against the given Sequelize instance.
 *
 * @param sequelize - Sequelize instance where the model is registered.
 * @returns Initialized `roles` model.
 */
export function defineRoleModel(sequelize: Sequelize): ModelStatic<Role> {
  return Role.init(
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
      tableName: 'roles',
      timestamps: true,
      underscored: true,
    },
  );
}
