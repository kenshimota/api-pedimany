import { Router } from 'express';

export type DatabaseHealthCheck = () => Promise<void>;

/**
 * Reports whether PostgreSQL can be reached through the given health check.
 *
 * @param checkDatabase - Function that resolves when PostgreSQL is reachable.
 * @returns True when the check succeeds, false when it rejects.
 */
async function isDatabaseReachable(checkDatabase: DatabaseHealthCheck): Promise<boolean> {
  try {
    await checkDatabase();
    return true;
  } catch {
    return false;
  }
}

/**
 * Creates the health router that checks API and PostgreSQL availability.
 *
 * @param checkDatabase - Function that resolves when PostgreSQL is reachable.
 * @returns Express router with GET /health.
 */
export function createHealthRouter(checkDatabase: DatabaseHealthCheck): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const reachable = await isDatabaseReachable(checkDatabase);

    if (reachable) {
      res.status(200).json({ status: 'ok', database: 'connected' });
      return;
    }

    res.status(503).json({ status: 'degraded', database: 'disconnected' });
  });

  return router;
}
