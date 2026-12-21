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
import {
  StoreVerificationEvent,
  defineStoreVerificationEventModel,
} from './store-verification-event.model';
import {
  StoreVerificationStatus,
  defineStoreVerificationStatusModel,
} from './store-verification-status.model';
import { UserClient, defineUserClientModel } from './user-client.model';
import { UserRole, defineUserRoleModel } from './user-role.model';
import { UserSession, defineUserSessionModel } from './user-session.model';
import { User, defineUserModel } from './user.model';

export interface DatabaseModels {
  Store: ModelStatic<Store>;
  StoreVerificationStatus: ModelStatic<StoreVerificationStatus>;
  StoreVerificationEvent: ModelStatic<StoreVerificationEvent>;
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
 * Initializes every Sequelize model without registering associations.
 *
 * @param sequelize - Sequelize instance where models are registered.
 * @returns Map of initialized models.
 */
function initializeModels(sequelize: Sequelize): DatabaseModels {
  return {
    Store: defineStoreModel(sequelize),
    StoreVerificationStatus: defineStoreVerificationStatusModel(sequelize),
    StoreVerificationEvent: defineStoreVerificationEventModel(sequelize),
    Role: defineRoleModel(sequelize),
    User: defineUserModel(sequelize),
    UserRole: defineUserRoleModel(sequelize),
    UserSession: defineUserSessionModel(sequelize),
    Client: defineClientModel(sequelize),
    UserClient: defineUserClientModel(sequelize),
    ServiceCategory: defineServiceCategoryModel(sequelize),
    Service: defineServiceModel(sequelize),
    AppointmentStatus: defineAppointmentStatusModel(sequelize),
    Appointment: defineAppointmentModel(sequelize),
    PaymentStatus: definePaymentStatusModel(sequelize),
    PaymentMethod: definePaymentMethodModel(sequelize),
    RenderedService: defineRenderedServiceModel(sequelize),
    Payment: definePaymentModel(sequelize),
  };
}

/**
 * Registers user, role, session and client-link associations.
 *
 * @param models - Initialized models map.
 */
function registerUserAssociations(models: DatabaseModels): void {
  const {
    Store,
    StoreVerificationStatus,
    StoreVerificationEvent,
    Role,
    User,
    UserRole,
    UserSession,
    Client,
    UserClient,
  } = models;

  Store.hasMany(User, { foreignKey: 'storeId', as: 'users' });
  User.belongsTo(Store, { foreignKey: 'storeId', as: 'store' });

  Store.belongsTo(StoreVerificationStatus, {
    foreignKey: 'verificationStatusId',
    as: 'verificationStatus',
  });
  StoreVerificationStatus.hasMany(Store, {
    foreignKey: 'verificationStatusId',
    as: 'stores',
  });
  Store.belongsTo(User, { foreignKey: 'verifiedByUserId', as: 'verifiedBy' });
  Store.hasMany(StoreVerificationEvent, { foreignKey: 'storeId', as: 'verificationEvents' });
  StoreVerificationEvent.belongsTo(Store, { foreignKey: 'storeId', as: 'store' });
  StoreVerificationEvent.belongsTo(StoreVerificationStatus, {
    foreignKey: 'verificationStatusId',
    as: 'verificationStatus',
  });
  StoreVerificationEvent.belongsTo(User, { foreignKey: 'changedByUserId', as: 'changedBy' });

  User.hasMany(UserRole, { foreignKey: 'userId', as: 'userRoles' });
  UserRole.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  Role.hasMany(UserRole, { foreignKey: 'roleId', as: 'userRoles' });
  UserRole.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });

  User.hasMany(UserSession, { foreignKey: 'userId', as: 'sessions' });
  UserSession.belongsTo(User, { foreignKey: 'userId', as: 'user' });

  Client.hasMany(UserClient, { foreignKey: 'clientId', as: 'userLinks' });
  UserClient.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
  User.hasMany(UserClient, { foreignKey: 'userId', as: 'clientLinks' });
  UserClient.belongsTo(User, { foreignKey: 'userId', as: 'user' });
}

/**
 * Registers catalog, appointment and rendered-service associations.
 *
 * @param models - Initialized models map.
 */
function registerCatalogAndAppointmentAssociations(models: DatabaseModels): void {
  const {
    ServiceCategory,
    Service,
    AppointmentStatus,
    Appointment,
    Client,
    PaymentStatus,
    RenderedService,
  } = models;

  ServiceCategory.hasMany(Service, { foreignKey: 'categoryId', as: 'services' });
  Service.belongsTo(ServiceCategory, { foreignKey: 'categoryId', as: 'category' });

  AppointmentStatus.hasMany(Appointment, { foreignKey: 'statusId', as: 'appointments' });
  Appointment.belongsTo(AppointmentStatus, { foreignKey: 'statusId', as: 'status' });
  Appointment.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
  Appointment.belongsTo(Service, { foreignKey: 'serviceId', as: 'service' });

  PaymentStatus.hasMany(RenderedService, {
    foreignKey: 'paymentStatusId',
    as: 'renderedServices',
  });
  RenderedService.belongsTo(PaymentStatus, {
    foreignKey: 'paymentStatusId',
    as: 'paymentStatus',
  });
  RenderedService.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
  RenderedService.belongsTo(Service, { foreignKey: 'serviceId', as: 'service' });
  RenderedService.belongsTo(Appointment, { foreignKey: 'appointmentId', as: 'appointment' });
}

/**
 * Registers payment and rendered-service payment associations.
 *
 * @param models - Initialized models map.
 */
function registerBillingAssociations(models: DatabaseModels): void {
  const { PaymentMethod, Payment, RenderedService } = models;

  PaymentMethod.hasMany(Payment, { foreignKey: 'paymentMethodId', as: 'payments' });
  Payment.belongsTo(PaymentMethod, { foreignKey: 'paymentMethodId', as: 'paymentMethod' });
  RenderedService.hasMany(Payment, { foreignKey: 'renderedServiceId', as: 'payments' });
  Payment.belongsTo(RenderedService, {
    foreignKey: 'renderedServiceId',
    as: 'renderedService',
  });
}

/**
 * Registers all Sequelize domain models and their associations.
 *
 * @param sequelize - Sequelize instance where models are registered.
 * @returns Map of initialized models.
 */
export function defineModels(sequelize: Sequelize): DatabaseModels {
  const models = initializeModels(sequelize);
  registerUserAssociations(models);
  registerCatalogAndAppointmentAssociations(models);
  registerBillingAssociations(models);
  return models;
}
