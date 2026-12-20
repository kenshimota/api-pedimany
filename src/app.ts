import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { ClientsRouterDependencies } from './clients/client.routes';
import { createCorsOptions } from './config/cors';
import type { Env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createV1Router } from './routes/v1';
import type { DatabaseHealthCheck } from './routes/v1/health.routes';

const PAYLOAD_LIMIT = '100kb';

export interface AppDependencies {
  env: Env;
  checkDatabase: DatabaseHealthCheck;
  clients?: ClientsRouterDependencies;
}

/**
 * Builds the Express application with security middleware, versioned routes
 * and centralized error handling.
 *
 * @param dependencies - Application environment, health check and client routes dependencies.
 * @returns Configured Express application.
 */
export function createApp({ env, checkDatabase, clients }: AppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors(createCorsOptions(env)));
  app.use(express.json({ limit: PAYLOAD_LIMIT }));
  app.use(express.urlencoded({ extended: false, limit: PAYLOAD_LIMIT }));
  app.use('/api/v1', createV1Router(checkDatabase, clients));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
