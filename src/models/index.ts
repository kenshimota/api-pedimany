import type { ModelStatic, Sequelize } from 'sequelize';
import { Client, defineClientModel } from './client.model';
import { UserClient, defineUserClientModel } from './user-client.model';

export interface DatabaseModels {
  Client: ModelStatic<Client>;
  UserClient: ModelStatic<UserClient>;
}

/**
 * Registers all Sequelize domain models and their associations.
 *
 * @param sequelize - Sequelize instance where models are registered.
 * @returns Map of initialized models.
 */
export function defineModels(sequelize: Sequelize): DatabaseModels {
  const ClientModel = defineClientModel(sequelize);
  const UserClientModel = defineUserClientModel(sequelize);

  ClientModel.hasMany(UserClientModel, {
    foreignKey: 'clientId',
    as: 'userLinks',
  });
  UserClientModel.belongsTo(ClientModel, {
    foreignKey: 'clientId',
    as: 'client',
  });

  return { Client: ClientModel, UserClient: UserClientModel };
}
