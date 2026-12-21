import type { Server } from 'node:http';
import type { Sequelize } from 'sequelize';
import { createApp, type AppDependencies } from './app';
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
import { loadEnv, type Env } from './config/env';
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

interface ServerRepositories {
  storeRepository: SequelizeStoreRepository;
  storeVerificationRepository: SequelizeStoreVerificationRepository;
  clientRepository: SequelizeClientRepository;
  serviceCategoryRepository: SequelizeServiceCategoryRepository;
  serviceRepository: SequelizeServiceRepository;
  appointmentStatusRepository: SequelizeAppointmentStatusRepository;
  appointmentRepository: SequelizeAppointmentRepository;
  paymentStatusRepository: SequelizePaymentStatusRepository;
  paymentMethodRepository: SequelizePaymentMethodRepository;
  renderedServiceRepository: SequelizeRenderedServiceRepository;
  manicuristDirectory: SequelizeManicuristDirectory;
  storeManicuristDirectory: SequelizeStoreManicuristDirectory;
  upcomingAppointmentChecker: SequelizeUpcomingAppointmentChecker;
}

/**
 * Instantiates every Sequelize-backed repository, directory and checker.
 *
 * @param models - Registered Sequelize models.
 * @returns Server repositories and domain helper ports.
 */
function buildRepositories(models: DatabaseModels): ServerRepositories {
  return {
    storeRepository: new SequelizeStoreRepository(models),
    storeVerificationRepository: new SequelizeStoreVerificationRepository(models),
    clientRepository: new SequelizeClientRepository(models),
    serviceCategoryRepository: new SequelizeServiceCategoryRepository(models),
    serviceRepository: new SequelizeServiceRepository(models),
    appointmentStatusRepository: new SequelizeAppointmentStatusRepository(models),
    appointmentRepository: new SequelizeAppointmentRepository(models),
    paymentStatusRepository: new SequelizePaymentStatusRepository(models),
    paymentMethodRepository: new SequelizePaymentMethodRepository(models),
    renderedServiceRepository: new SequelizeRenderedServiceRepository(models),
    manicuristDirectory: new SequelizeManicuristDirectory(models),
    storeManicuristDirectory: new SequelizeStoreManicuristDirectory(models),
    upcomingAppointmentChecker: new SequelizeUpcomingAppointmentChecker(models),
  };
}

/**
 * Assembles the router dependencies consumed by the Express application.
 *
 * @param env - Validated environment configuration.
 * @param sequelize - Sequelize instance used by the health check.
 * @param repositories - Server repositories and domain helper ports.
 * @param authWiring - Authentication repositories, middleware and clock.
 * @returns Application dependencies for router construction.
 */
function buildAppDependencies(
  env: Env,
  sequelize: Sequelize,
  repositories: ServerRepositories,
  authWiring: ReturnType<typeof buildAuthWiring>,
): AppDependencies {
  const authenticate = authWiring.authenticate;

  return {
    env,
    checkDatabase: async () => {
      await sequelize.authenticate();
    },
    auth: {
      userRepository: authWiring.userRepository,
      sessionRepository: authWiring.sessionRepository,
      clientRepository: repositories.clientRepository,
      authenticate,
      clock: authWiring.clock,
      sessionTtlMs: authWiring.sessionTtlMs,
    },
    users: {
      userRepository: authWiring.userRepository,
      storeRepository: repositories.storeRepository,
      clientRepository: repositories.clientRepository,
      sessionRepository: authWiring.sessionRepository,
      upcomingAppointmentChecker: repositories.upcomingAppointmentChecker,
      clock: authWiring.clock,
      authenticate,
    },
    clients: {
      repository: repositories.clientRepository,
      authenticate,
    },
    serviceCategories: {
      repository: repositories.serviceCategoryRepository,
      authenticate,
    },
    services: {
      repository: repositories.serviceRepository,
      authenticate,
    },
    appointments: {
      repository: repositories.appointmentRepository,
      statusRepository: repositories.appointmentStatusRepository,
      clientRepository: repositories.clientRepository,
      serviceRepository: repositories.serviceRepository,
      storeRepository: repositories.storeRepository,
      manicuristDirectory: repositories.manicuristDirectory,
      authenticate,
    },
    appointmentStatuses: {
      repository: repositories.appointmentStatusRepository,
      authenticate,
    },
    renderedServices: {
      repository: repositories.renderedServiceRepository,
      statusRepository: repositories.paymentStatusRepository,
      methodRepository: repositories.paymentMethodRepository,
      clientRepository: repositories.clientRepository,
      serviceRepository: repositories.serviceRepository,
      appointmentRepository: repositories.appointmentRepository,
      authenticate,
    },
    paymentStatuses: {
      repository: repositories.paymentStatusRepository,
      authenticate,
    },
    paymentMethods: {
      repository: repositories.paymentMethodRepository,
      authenticate,
    },
    stores: {
      repository: repositories.storeRepository,
      serviceRepository: repositories.serviceRepository,
      manicuristDirectory: repositories.storeManicuristDirectory,
      authenticate,
    },
    superAdminStores: {
      repository: repositories.storeRepository,
      verificationRepository: repositories.storeVerificationRepository,
      clock: authWiring.clock,
      authenticate,
    },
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
  const repositories = buildRepositories(models);
  const authWiring = buildAuthWiring(models, env.authSessionTtlMinutes * 60_000);
  const app = createApp(buildAppDependencies(env, sequelize, repositories, authWiring));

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
