import { Router } from 'express';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { SessionRepository } from '../auth/session.repository';
import type { ClientRepository } from '../clients/client.repository';
import type { StoreRepository } from '../stores/store.repository';
import {
  NoUpcomingAppointmentsChecker,
  type UpcomingAppointmentChecker,
} from './upcoming-appointment.checker';
import { UserService } from './user.service';
import type { UserRepository } from './user.repository';

export interface UsersRouterDependencies {
  userRepository: UserRepository;
  storeRepository: StoreRepository;
  clientRepository: ClientRepository;
  sessionRepository: SessionRepository;
  upcomingAppointmentChecker?: UpcomingAppointmentChecker;
  clock?: () => Date;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the `/api/v1/users` admin router with authentication and role checks.
 *
 * @param dependencies - User stores, repositories, checker and optional auth.
 * @returns Express router for administrative user management.
 */
export function createUsersRouter(dependencies: UsersRouterDependencies): Router {
  const service = new UserService({
    userRepository: dependencies.userRepository,
    storeRepository: dependencies.storeRepository,
    clientRepository: dependencies.clientRepository,
    sessionRepository: dependencies.sessionRepository,
    upcomingAppointmentChecker:
      dependencies.upcomingAppointmentChecker ?? new NoUpcomingAppointmentsChecker(),
    clock: dependencies.clock,
  });
  const authenticate = dependencies.authenticate ?? denyUnauthenticated;
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.use(authenticate);

  router.post('/', async (req, res) => {
    const actor = requireActor(req);
    const created = await service.create(actor, req.body);
    res.status(201).json({ data: created });
  });

  router.get('/', async (req, res) => {
    const actor = requireActor(req);
    const result = await service.list(actor, req.query);
    res.status(200).json(result);
  });

  router.get('/:id', async (req, res) => {
    const actor = requireActor(req);
    const detail = await service.get(actor, req.params.id);
    res.status(200).json({ data: detail });
  });

  router.patch('/:id', async (req, res) => {
    const actor = requireActor(req);
    const updated = await service.update(actor, req.params.id, req.body);
    res.status(200).json({ data: updated });
  });

  router.delete('/:id', async (req, res) => {
    const actor = requireActor(req);
    const deactivated = await service.deactivate(actor, req.params.id);
    res.status(200).json({ data: deactivated });
  });

  return router;
}
