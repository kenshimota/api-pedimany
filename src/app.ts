import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { AppointmentStatusesRouterDependencies } from './appointments/appointment-status.routes';
import type { AppointmentsRouterDependencies } from './appointments/appointment.routes';
import type { AuthRouterDependencies } from './auth/auth.routes';
import type { PaymentMethodsRouterDependencies } from './billing/payment-method.routes';
import type { PaymentStatusesRouterDependencies } from './billing/payment-status.routes';
import type { RenderedServicesRouterDependencies } from './billing/rendered-service.routes';
import type { ServiceCategoriesRouterDependencies } from './catalog/category.routes';
import type { ServicesRouterDependencies } from './catalog/service.routes';
import type { ClientsRouterDependencies } from './clients/client.routes';
import { createCorsOptions } from './config/cors';
import type { Env } from './config/env';
import { createDocsRouter } from './docs/docs.routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createV1Router } from './routes/v1';
import type { DatabaseHealthCheck } from './routes/v1/health.routes';
import type { StoresRouterDependencies } from './stores/store.routes';
import type { SuperAdminStoresRouterDependencies } from './super-admin/super-admin.stores.routes';
import type { UsersRouterDependencies } from './users/user.routes';

const PAYLOAD_LIMIT = '100kb';

export interface AppDependencies {
  env: Env;
  checkDatabase: DatabaseHealthCheck;
  clients?: ClientsRouterDependencies;
  serviceCategories?: ServiceCategoriesRouterDependencies;
  services?: ServicesRouterDependencies;
  appointments?: AppointmentsRouterDependencies;
  appointmentStatuses?: AppointmentStatusesRouterDependencies;
  renderedServices?: RenderedServicesRouterDependencies;
  paymentStatuses?: PaymentStatusesRouterDependencies;
  paymentMethods?: PaymentMethodsRouterDependencies;
  stores?: StoresRouterDependencies;
  auth?: AuthRouterDependencies;
  users?: UsersRouterDependencies;
  superAdminStores?: SuperAdminStoresRouterDependencies;
}

/**
 * Builds the Express application with security middleware, versioned routes
 * and centralized error handling.
 *
 * @param dependencies - Application environment, health check and domain routes dependencies.
 * @returns Configured Express application.
 */
export function createApp({
  env,
  checkDatabase,
  clients,
  serviceCategories,
  services,
  appointments,
  appointmentStatuses,
  renderedServices,
  paymentStatuses,
  paymentMethods,
  stores,
  auth,
  users,
  superAdminStores,
}: AppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');
  // Never trust X-Forwarded-For by default: req.ip is the socket peer address.
  // Behind a reverse proxy, configure this explicitly together with a shared
  // rate-limit store; see docs/database-business-rules.md.
  app.set('trust proxy', false);
  app.use(helmet());
  app.use(cors(createCorsOptions(env)));
  app.use('/api', createDocsRouter());
  app.use(helmet());
  app.use(express.json({ limit: PAYLOAD_LIMIT }));
  app.use(express.urlencoded({ extended: false, limit: PAYLOAD_LIMIT }));
  app.use(
    '/api/v1',
    createV1Router(
      checkDatabase,
      clients,
      serviceCategories,
      services,
      appointments,
      appointmentStatuses,
      renderedServices,
      paymentStatuses,
      paymentMethods,
      stores,
      auth,
      users,
      superAdminStores,
    ),
  );
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
