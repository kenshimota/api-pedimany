import { Router } from 'express';
import {
  createAppointmentStatusesRouter,
  type AppointmentStatusesRouterDependencies,
} from '../../appointments/appointment-status.routes';
import {
  createAppointmentsRouter,
  type AppointmentsRouterDependencies,
} from '../../appointments/appointment.routes';
import {
  createServiceCategoriesRouter,
  type ServiceCategoriesRouterDependencies,
} from '../../catalog/category.routes';
import {
  createServicesRouter,
  type ServicesRouterDependencies,
} from '../../catalog/service.routes';
import { createClientsRouter, type ClientsRouterDependencies } from '../../clients/client.routes';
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
 * @returns Express router mounted under /api/v1.
 */
export function createV1Router(
  checkDatabase: DatabaseHealthCheck,
  clients?: ClientsRouterDependencies,
  serviceCategories?: ServiceCategoriesRouterDependencies,
  services?: ServicesRouterDependencies,
  appointments?: AppointmentsRouterDependencies,
  appointmentStatuses?: AppointmentStatusesRouterDependencies,
): Router {
  const router = Router();

  router.use('/health', createHealthRouter(checkDatabase));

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

  return router;
}
