import type { Server } from 'node:http';
import type { Sequelize } from 'sequelize';
import { createApp } from './app';
import { SequelizeManicuristDirectory } from './appointments/sequelize.manicurist.directory';
import { SequelizeAppointmentStatusRepository } from './appointments/sequelize.appointment-status.repository';
import { SequelizeAppointmentRepository } from './appointments/sequelize.appointment.repository';
import { createAuthenticateMiddleware } from './auth/authenticate.middleware';
import { SequelizeSessionRepository } from './auth/sequelize.session.repository';
import { SequelizePaymentMethodRepository } from './billing/sequelize.payment-method.repository';
import { SequelizePaymentStatusRepository } from './billing/sequelize.payment-status.repository';
import { SequelizeRenderedServiceRepository } from './billing/sequelize.rendered-service.repository';
import { SequelizeServiceCategoryRepository } from './catalog/sequelize.category.repository';
import { SequelizeServiceRepository } from './catalog/sequelize.service.repository';
import { SequelizeClientRepository } from './clients/sequelize.client.repository';
import { loadEnv } from './config/env';
import { createSequelize } from './database/sequelize';
import { defineModels, type DatabaseModels } from './models';
import { SequelizeStoreRepository } from './stores/sequelize.store.repository';
import { SequelizeStoreManicuristDirectory } from './stores/sequelize.store-manicurist.directory';
import { SequelizeStoreVerificationRepository } from './stores/sequelize.store-verification.repository';
import { SequelizeUpcomingAppointmentChecker } from './users/upcoming-appointment.checker';
import { SequelizeUserRepository } from './users/sequelize.user.repository';

/**
 * Registers graceful shutdown handlers for termination signals.
 *
 * @param server - Running HTTP server.
 * @param sequelize - Sequelize instance to close.
 */
function registerShutdownHandlers(server: Server, sequelize: Sequelize): void {
  let shuttingDown = false;

  const shutdown = (): void => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    server.close(() => {
      void sequelize
        .close()
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

/**
 * Attempts the initial database connection and logs its outcome without
 * aborting server startup.
 *
 * @param sequelize - Sequelize instance to authenticate.
 */
async function logDatabaseConnectivity(sequelize: Sequelize): Promise<void> {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL connection established');
  } catch {
    console.error('PostgreSQL is not reachable; /api/v1/health will report disconnected');
  }
}

/**
 * Builds the real user and session repositories plus authentication middleware.
 *
 * @param models - Registered Sequelize models.
 * @param sessionTtlMs - Session lifetime in milliseconds.
 * @returns Authentication wiring shared by routers and directories.
 */
function buildAuthWiring(models: DatabaseModels, sessionTtlMs: number) {
  const userRepository = new SequelizeUserRepository(models);
  const sessionRepository = new SequelizeSessionRepository(models);
  const clock = () => new Date();
  const authenticate = createAuthenticateMiddleware({
    userRepository,
    sessionRepository,
    clock,
  });

  return {
    userRepository,
    sessionRepository,
    authenticate,
    sessionTtlMs,
    clock,
  };
}

/**
 * Validates configuration, creates the database client and starts the HTTP server.
 *
 * @returns Resolves once the server is listening.
 */
async function startServer(): Promise<void> {
  const env = loadEnv();
  const sequelize = createSequelize(env);
  const models = defineModels(sequelize);
  const storeRepository = new SequelizeStoreRepository(models);
  const storeVerificationRepository = new SequelizeStoreVerificationRepository(models);
  const clientRepository = new SequelizeClientRepository(models);
  const serviceCategoryRepository = new SequelizeServiceCategoryRepository(models);
  const serviceRepository = new SequelizeServiceRepository(models);
  const appointmentStatusRepository = new SequelizeAppointmentStatusRepository(models);
  const appointmentRepository = new SequelizeAppointmentRepository(models);
  const paymentStatusRepository = new SequelizePaymentStatusRepository(models);
  const paymentMethodRepository = new SequelizePaymentMethodRepository(models);
  const renderedServiceRepository = new SequelizeRenderedServiceRepository(models);
  const manicuristDirectory = new SequelizeManicuristDirectory(models);
  const storeManicuristDirectory = new SequelizeStoreManicuristDirectory(models);
  const upcomingAppointmentChecker = new SequelizeUpcomingAppointmentChecker(models);
  const authWiring = buildAuthWiring(models, env.authSessionTtlMinutes * 60_000);
  const authenticate = authWiring.authenticate;
  const app = createApp({
    env,
    checkDatabase: async () => {
      await sequelize.authenticate();
    },
    auth: {
      userRepository: authWiring.userRepository,
      sessionRepository: authWiring.sessionRepository,
      clientRepository,
      authenticate,
      clock: authWiring.clock,
      sessionTtlMs: authWiring.sessionTtlMs,
    },
    users: {
      userRepository: authWiring.userRepository,
      storeRepository,
      clientRepository,
      sessionRepository: authWiring.sessionRepository,
      upcomingAppointmentChecker,
      clock: authWiring.clock,
      authenticate,
    },
    clients: {
      repository: clientRepository,
      authenticate,
    },
    serviceCategories: {
      repository: serviceCategoryRepository,
      authenticate,
    },
    services: {
      repository: serviceRepository,
      authenticate,
    },
    appointments: {
      repository: appointmentRepository,
      statusRepository: appointmentStatusRepository,
      clientRepository,
      serviceRepository,
      storeRepository,
      manicuristDirectory,
      authenticate,
    },
    appointmentStatuses: {
      repository: appointmentStatusRepository,
      authenticate,
    },
    renderedServices: {
      repository: renderedServiceRepository,
      statusRepository: paymentStatusRepository,
      methodRepository: paymentMethodRepository,
      clientRepository,
      serviceRepository,
      appointmentRepository,
      authenticate,
    },
    paymentStatuses: {
      repository: paymentStatusRepository,
      authenticate,
    },
    paymentMethods: {
      repository: paymentMethodRepository,
      authenticate,
    },
    stores: {
      repository: storeRepository,
      serviceRepository,
      manicuristDirectory: storeManicuristDirectory,
      authenticate,
    },
    superAdminStores: {
      repository: storeRepository,
      verificationRepository: storeVerificationRepository,
      clock: authWiring.clock,
      authenticate,
    },
  });

  const server = app.listen(env.port, () => {
    console.log(`API listening on port ${env.port}`);
  });

  await logDatabaseConnectivity(sequelize);
  registerShutdownHandlers(server, sequelize);
}

startServer().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'unknown error';
  console.error(`Failed to start API: ${message}`);
  process.exit(1);
});
