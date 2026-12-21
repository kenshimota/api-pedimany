import type { ModelStatic, Sequelize } from 'sequelize';
import { AppointmentStatus, defineAppointmentStatusModel } from './appointment-status.model';
import { Appointment, defineAppointmentModel } from './appointment.model';
import { Client, defineClientModel } from './client.model';
import { PaymentMethod, definePaymentMethodModel } from './payment-method.model';
import { PaymentStatus, definePaymentStatusModel } from './payment-status.model';
import { Payment, definePaymentModel } from './payment.model';
import { RenderedService, defineRenderedServiceModel } from './rendered-service.model';
import { Service, defineServiceModel } from './service.model';
import { ServiceCategory, defineServiceCategoryModel } from './service-category.model';
import { Store, defineStoreModel } from './store.model';
import { UserClient, defineUserClientModel } from './user-client.model';

export interface DatabaseModels {
  Store: ModelStatic<Store>;
  Client: ModelStatic<Client>;
  UserClient: ModelStatic<UserClient>;
  ServiceCategory: ModelStatic<ServiceCategory>;
  Service: ModelStatic<Service>;
  AppointmentStatus: ModelStatic<AppointmentStatus>;
  Appointment: ModelStatic<Appointment>;
  PaymentStatus: ModelStatic<PaymentStatus>;
  PaymentMethod: ModelStatic<PaymentMethod>;
  RenderedService: ModelStatic<RenderedService>;
  Payment: ModelStatic<Payment>;
}

/**
 * Registers all Sequelize domain models and their associations.
 *
 * @param sequelize - Sequelize instance where models are registered.
 * @returns Map of initialized models.
 */
export function defineModels(sequelize: Sequelize): DatabaseModels {
  const StoreModel = defineStoreModel(sequelize);
  const ClientModel = defineClientModel(sequelize);
  const UserClientModel = defineUserClientModel(sequelize);
  const ServiceCategoryModel = defineServiceCategoryModel(sequelize);
  const ServiceModel = defineServiceModel(sequelize);
  const AppointmentStatusModel = defineAppointmentStatusModel(sequelize);
  const AppointmentModel = defineAppointmentModel(sequelize);
  const PaymentStatusModel = definePaymentStatusModel(sequelize);
  const PaymentMethodModel = definePaymentMethodModel(sequelize);
  const RenderedServiceModel = defineRenderedServiceModel(sequelize);
  const PaymentModel = definePaymentModel(sequelize);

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

  PaymentStatusModel.hasMany(RenderedServiceModel, {
    foreignKey: 'paymentStatusId',
    as: 'renderedServices',
  });
  RenderedServiceModel.belongsTo(PaymentStatusModel, {
    foreignKey: 'paymentStatusId',
    as: 'paymentStatus',
  });
  RenderedServiceModel.belongsTo(ClientModel, {
    foreignKey: 'clientId',
    as: 'client',
  });
  RenderedServiceModel.belongsTo(ServiceModel, {
    foreignKey: 'serviceId',
    as: 'service',
  });
  RenderedServiceModel.belongsTo(AppointmentModel, {
    foreignKey: 'appointmentId',
    as: 'appointment',
  });

  PaymentMethodModel.hasMany(PaymentModel, {
    foreignKey: 'paymentMethodId',
    as: 'payments',
  });
  PaymentModel.belongsTo(PaymentMethodModel, {
    foreignKey: 'paymentMethodId',
    as: 'paymentMethod',
  });
  RenderedServiceModel.hasMany(PaymentModel, {
    foreignKey: 'renderedServiceId',
    as: 'payments',
  });
  PaymentModel.belongsTo(RenderedServiceModel, {
    foreignKey: 'renderedServiceId',
    as: 'renderedService',
  });

  return {
    Store: StoreModel,
    Client: ClientModel,
    UserClient: UserClientModel,
    ServiceCategory: ServiceCategoryModel,
    Service: ServiceModel,
    AppointmentStatus: AppointmentStatusModel,
    Appointment: AppointmentModel,
    PaymentStatus: PaymentStatusModel,
    PaymentMethod: PaymentMethodModel,
    RenderedService: RenderedServiceModel,
    Payment: PaymentModel,
  };
}
