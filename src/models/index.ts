import type { ModelStatic, Sequelize } from 'sequelize';
import { Client, defineClientModel } from './client.model';
import { Service, defineServiceModel } from './service.model';
import { ServiceCategory, defineServiceCategoryModel } from './service-category.model';
import { UserClient, defineUserClientModel } from './user-client.model';

export interface DatabaseModels {
  Client: ModelStatic<Client>;
  UserClient: ModelStatic<UserClient>;
  ServiceCategory: ModelStatic<ServiceCategory>;
  Service: ModelStatic<Service>;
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
  const ServiceCategoryModel = defineServiceCategoryModel(sequelize);
  const ServiceModel = defineServiceModel(sequelize);

  ClientModel.hasMany(UserClientModel, {
    foreignKey: 'clientId',
    as: 'userLinks',
  });
  UserClientModel.belongsTo(ClientModel, {
    foreignKey: 'clientId',
    as: 'client',
  });

  ServiceCategoryModel.hasMany(ServiceModel, {
    foreignKey: 'categoryId',
    as: 'services',
  });
  ServiceModel.belongsTo(ServiceCategoryModel, {
    foreignKey: 'categoryId',
    as: 'category',
  });

  return {
    Client: ClientModel,
    UserClient: UserClientModel,
    ServiceCategory: ServiceCategoryModel,
    Service: ServiceModel,
  };
}
