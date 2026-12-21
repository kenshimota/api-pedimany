import type { ModelStatic, Sequelize } from 'sequelize';
import { AppointmentStatus, defineAppointmentStatusModel } from './appointment-status.model';
import { Appointment, defineAppointmentModel } from './appointment.model';
import { Client, defineClientModel } from './client.model';
import { Service, defineServiceModel } from './service.model';
import { ServiceCategory, defineServiceCategoryModel } from './service-category.model';
import { UserClient, defineUserClientModel } from './user-client.model';

export interface DatabaseModels {
  Client: ModelStatic<Client>;
  UserClient: ModelStatic<UserClient>;
  ServiceCategory: ModelStatic<ServiceCategory>;
  Service: ModelStatic<Service>;
  AppointmentStatus: ModelStatic<AppointmentStatus>;
  Appointment: ModelStatic<Appointment>;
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
  const AppointmentStatusModel = defineAppointmentStatusModel(sequelize);
  const AppointmentModel = defineAppointmentModel(sequelize);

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

  AppointmentStatusModel.hasMany(AppointmentModel, {
    foreignKey: 'statusId',
    as: 'appointments',
  });
  AppointmentModel.belongsTo(AppointmentStatusModel, {
    foreignKey: 'statusId',
    as: 'status',
  });
  AppointmentModel.belongsTo(ClientModel, {
    foreignKey: 'clientId',
    as: 'client',
  });
  AppointmentModel.belongsTo(ServiceModel, {
    foreignKey: 'serviceId',
    as: 'service',
  });

  return {
    Client: ClientModel,
    UserClient: UserClientModel,
    ServiceCategory: ServiceCategoryModel,
    Service: ServiceModel,
    AppointmentStatus: AppointmentStatusModel,
    Appointment: AppointmentModel,
  };
}
