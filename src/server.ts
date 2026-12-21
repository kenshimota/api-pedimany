import type { Server } from 'node:http';
import type { Sequelize } from 'sequelize';
import { createApp } from './app';
import { FailClosedManicuristDirectory } from './appointments/manicurist.directory';
import { SequelizeAppointmentStatusRepository } from './appointments/sequelize.appointment-status.repository';
import { SequelizeAppointmentRepository } from './appointments/sequelize.appointment.repository';
import { denyUnauthenticated } from './auth/actor';
import { SequelizePaymentMethodRepository } from './billing/sequelize.payment-method.repository';
import { SequelizePaymentStatusRepository } from './billing/sequelize.payment-status.repository';
import { SequelizeRenderedServiceRepository } from './billing/sequelize.rendered-service.repository';
import { SequelizeServiceCategoryRepository } from './catalog/sequelize.category.repository';
import { SequelizeServiceRepository } from './catalog/sequelize.service.repository';
import { SequelizeClientRepository } from './clients/sequelize.client.repository';
import { loadEnv } from './config/env';
import { createSequelize } from './database/sequelize';
import { defineModels } from './models';
import { SequelizeStoreRepository } from './stores/sequelize.store.repository';
import { FailClosedStoreManicuristDirectory } from './stores/store-manicurist.directory';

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
 * Validates configuration, creates the database client and starts the HTTP server.
 *
 * @returns Resolves once the server is listening.
 */
async function startServer(): Promise<void> {
  const env = loadEnv();
  const sequelize = createSequelize(env);
  const models = defineModels(sequelize);
  const storeRepository = new SequelizeStoreRepository(models);
  const clientRepository = new SequelizeClientRepository(models);
  const serviceCategoryRepository = new SequelizeServiceCategoryRepository(models);
  const serviceRepository = new SequelizeServiceRepository(models);
  const appointmentStatusRepository = new SequelizeAppointmentStatusRepository(models);
  const appointmentRepository = new SequelizeAppointmentRepository(models);
  const paymentStatusRepository = new SequelizePaymentStatusRepository(models);
  const paymentMethodRepository = new SequelizePaymentMethodRepository(models);
  const renderedServiceRepository = new SequelizeRenderedServiceRepository(models);
  const manicuristDirectory = new FailClosedManicuristDirectory();
  const storeManicuristDirectory = new FailClosedStoreManicuristDirectory();
  const app = createApp({
    env,
    checkDatabase: async () => {
      await sequelize.authenticate();
    },
    clients: {
      repository: clientRepository,
      authenticate: denyUnauthenticated,
    },
    serviceCategories: {
      repository: serviceCategoryRepository,
      authenticate: denyUnauthenticated,
    },
    services: {
      repository: serviceRepository,
      authenticate: denyUnauthenticated,
    },
    appointments: {
      repository: appointmentRepository,
      statusRepository: appointmentStatusRepository,
      clientRepository,
      serviceRepository,
      storeRepository,
      manicuristDirectory,
      authenticate: denyUnauthenticated,
    },
    appointmentStatuses: {
      repository: appointmentStatusRepository,
      authenticate: denyUnauthenticated,
    },
    renderedServices: {
      repository: renderedServiceRepository,
      statusRepository: paymentStatusRepository,
      methodRepository: paymentMethodRepository,
      clientRepository,
      serviceRepository,
      appointmentRepository,
      authenticate: denyUnauthenticated,
    },
    paymentStatuses: {
      repository: paymentStatusRepository,
      authenticate: denyUnauthenticated,
    },
    paymentMethods: {
      repository: paymentMethodRepository,
      authenticate: denyUnauthenticated,
    },
    stores: {
      repository: storeRepository,
      serviceRepository,
      manicuristDirectory: storeManicuristDirectory,
      authenticate: denyUnauthenticated,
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
