import { Router } from 'express';
import { createClientsRouter, type ClientsRouterDependencies } from '../../clients/client.routes';
import { type DatabaseHealthCheck, createHealthRouter } from './health.routes';

/**
 * Creates the version 1 API router.
 *
 * @param checkDatabase - Function that resolves when PostgreSQL is reachable.
 * @param clients - Optional clients router dependencies.
 * @returns Express router mounted under /api/v1.
 */
export function createV1Router(
  checkDatabase: DatabaseHealthCheck,
  clients?: ClientsRouterDependencies,
): Router {
  const router = Router();

  router.use('/health', createHealthRouter(checkDatabase));

  if (clients) {
    router.use('/clients', createClientsRouter(clients));
  }

  return router;
}
