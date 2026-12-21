import type { ModelStatic, Sequelize } from 'sequelize';
import { AppointmentStatus, defineAppointmentStatusModel } from './appointment-status.model';
import { Appointment, defineAppointmentModel } from './appointment.model';
import { Client, defineClientModel } from './client.model';
import { PaymentMethod, definePaymentMethodModel } from './payment-method.model';
import { PaymentStatus, definePaymentStatusModel } from './payment-status.model';
import { Payment, definePaymentModel } from './payment.model';
import { RenderedService, defineRenderedServiceModel } from './rendered-service.model';
import { Role, defineRoleModel } from './role.model';
import { Service, defineServiceModel } from './service.model';
import { ServiceCategory, defineServiceCategoryModel } from './service-category.model';
import { Store, defineStoreModel } from './store.model';
import { UserClient, defineUserClientModel } from './user-client.model';
import { UserRole, defineUserRoleModel } from './user-role.model';
import { UserSession, defineUserSessionModel } from './user-session.model';
import { User, defineUserModel } from './user.model';

export interface DatabaseModels {
  Store: ModelStatic<Store>;
  Role: ModelStatic<Role>;
  User: ModelStatic<User>;
  UserRole: ModelStatic<UserRole>;
  UserSession: ModelStatic<UserSession>;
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
  const RoleModel = defineRoleModel(sequelize);
  const UserModel = defineUserModel(sequelize);
  const UserRoleModel = defineUserRoleModel(sequelize);
  const UserSessionModel = defineUserSessionModel(sequelize);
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

  StoreModel.hasMany(UserModel, { foreignKey: 'storeId', as: 'users' });
  UserModel.belongsTo(StoreModel, { foreignKey: 'storeId', as: 'store' });

  UserModel.hasMany(UserRoleModel, { foreignKey: 'userId', as: 'userRoles' });
  UserRoleModel.belongsTo(UserModel, { foreignKey: 'userId', as: 'user' });
  RoleModel.hasMany(UserRoleModel, { foreignKey: 'roleId', as: 'userRoles' });
  UserRoleModel.belongsTo(RoleModel, { foreignKey: 'roleId', as: 'role' });

  UserModel.hasMany(UserSessionModel, { foreignKey: 'userId', as: 'sessions' });
  UserSessionModel.belongsTo(UserModel, { foreignKey: 'userId', as: 'user' });

  ClientModel.hasMany(UserClientModel, {
    foreignKey: 'clientId',
    as: 'userLinks',
  });
  UserClientModel.belongsTo(ClientModel, {
    foreignKey: 'clientId',
    as: 'client',
  });
  UserModel.hasMany(UserClientModel, { foreignKey: 'userId', as: 'clientLinks' });
  UserClientModel.belongsTo(UserModel, { foreignKey: 'userId', as: 'user' });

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
    Role: RoleModel,
    User: UserModel,
    UserRole: UserRoleModel,
    UserSession: UserSessionModel,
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
