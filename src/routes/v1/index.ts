import { Router } from 'express';
import { type DatabaseHealthCheck, createHealthRouter } from './health.routes';

/**
 * Creates the version 1 API router.
 *
 * @param checkDatabase - Function that resolves when PostgreSQL is reachable.
 * @returns Express router mounted under /api/v1.
 */
export function createV1Router(checkDatabase: DatabaseHealthCheck): Router {
  const router = Router();

  router.use('/health', createHealthRouter(checkDatabase));

  return router;
}
