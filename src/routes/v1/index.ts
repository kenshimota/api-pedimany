import { Router } from 'express';
import {
  createAppointmentStatusesRouter,
  type AppointmentStatusesRouterDependencies,
} from '../../appointments/appointment-status.routes';
import {
  createAppointmentsRouter,
  type AppointmentsRouterDependencies,
} from '../../appointments/appointment.routes';
import { createAuthRouter, type AuthRouterDependencies } from '../../auth/auth.routes';
import {
  createPaymentMethodsRouter,
  type PaymentMethodsRouterDependencies,
} from '../../billing/payment-method.routes';
import {
  createPaymentStatusesRouter,
  type PaymentStatusesRouterDependencies,
} from '../../billing/payment-status.routes';
import {
  createRenderedServicesRouter,
  type RenderedServicesRouterDependencies,
} from '../../billing/rendered-service.routes';
import {
  createServiceCategoriesRouter,
  type ServiceCategoriesRouterDependencies,
} from '../../catalog/category.routes';
import {
  createServicesRouter,
  type ServicesRouterDependencies,
} from '../../catalog/service.routes';
import { createClientsRouter, type ClientsRouterDependencies } from '../../clients/client.routes';
import { createStoresRouter, type StoresRouterDependencies } from '../../stores/store.routes';
import {
  createSuperAdminStoresRouter,
  type SuperAdminStoresRouterDependencies,
} from '../../super-admin/super-admin.stores.routes';
import { createUsersRouter, type UsersRouterDependencies } from '../../users/user.routes';
import { type DatabaseHealthCheck, createHealthRouter } from './health.routes';

/**
 * Creates the version 1 API router.
 *
 * @param checkDatabase - Function that resolves when PostgreSQL is reachable.
 * @param clients - Optional clients router dependencies.
 * @param serviceCategories - Optional service categories router dependencies.
 * @param services - Optional services router dependencies.
 * @param appointments - Optional appointments router dependencies.
 * @param appointmentStatuses - Optional appointment status router dependencies.
 * @param renderedServices - Optional rendered services router dependencies.
 * @param paymentStatuses - Optional payment status catalog router dependencies.
 * @param paymentMethods - Optional payment method catalog router dependencies.
 * @param stores - Optional stores router dependencies.
 * @param auth - Optional authentication router dependencies.
 * @param users - Optional admin users router dependencies.
 * @param superAdminStores - Optional super-admin store verification dependencies.
 * @returns Express router mounted under /api/v1.
 */
export function createV1Router(
  checkDatabase: DatabaseHealthCheck,
  clients?: ClientsRouterDependencies,
  serviceCategories?: ServiceCategoriesRouterDependencies,
  services?: ServicesRouterDependencies,
  appointments?: AppointmentsRouterDependencies,
  appointmentStatuses?: AppointmentStatusesRouterDependencies,
  renderedServices?: RenderedServicesRouterDependencies,
  paymentStatuses?: PaymentStatusesRouterDependencies,
  paymentMethods?: PaymentMethodsRouterDependencies,
  stores?: StoresRouterDependencies,
  auth?: AuthRouterDependencies,
  users?: UsersRouterDependencies,
  superAdminStores?: SuperAdminStoresRouterDependencies,
): Router {
  const router = Router();

  router.use('/health', createHealthRouter(checkDatabase));

  if (auth) {
    router.use('/auth', createAuthRouter(auth));
  }

  if (users) {
    router.use('/users', createUsersRouter(users));
  }

  if (clients) {
    router.use('/clients', createClientsRouter(clients));
  }

  if (serviceCategories) {
    router.use('/service-categories', createServiceCategoriesRouter(serviceCategories));
  }

  if (services) {
    router.use('/services', createServicesRouter(services));
  }

  if (appointments) {
    router.use('/appointments', createAppointmentsRouter(appointments));
  }

  if (appointmentStatuses) {
    router.use('/appointment-statuses', createAppointmentStatusesRouter(appointmentStatuses));
  }

  if (renderedServices) {
    router.use('/rendered-services', createRenderedServicesRouter(renderedServices));
  }

  if (paymentStatuses) {
    router.use('/payment-statuses', createPaymentStatusesRouter(paymentStatuses));
  }

  if (paymentMethods) {
    router.use('/payment-methods', createPaymentMethodsRouter(paymentMethods));
  }

  if (stores) {
    router.use('/stores', createStoresRouter(stores));
  }

  if (superAdminStores) {
    router.use('/super-admin/stores', createSuperAdminStoresRouter(superAdminStores));
  }

  return router;
}
