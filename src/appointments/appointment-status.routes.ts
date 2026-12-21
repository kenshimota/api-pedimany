import { Router } from 'express';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { AppointmentStatusRepository } from './appointment.status.repository';
import { AppointmentStatusService } from './appointment-status.service';

export interface AppointmentStatusesRouterDependencies {
  repository: AppointmentStatusRepository;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the read-only `/api/v1/appointment-statuses` router.
 *
 * @param dependencies - Status repository and optional authentication middleware.
 * @returns Express router for the appointment status catalog.
 */
export function createAppointmentStatusesRouter(
  dependencies: AppointmentStatusesRouterDependencies,
): Router {
  const service = new AppointmentStatusService(dependencies.repository);
  const authenticate = dependencies.authenticate ?? denyUnauthenticated;
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.use(authenticate);

  router.get('/', async (req, res) => {
    const actor = requireActor(req);
    const statuses = await service.list(actor);
    res.status(200).json({ data: statuses });
  });

  return router;
}
