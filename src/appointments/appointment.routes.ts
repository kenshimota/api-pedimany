import { Router } from 'express';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { ServiceRepository } from '../catalog/service.repository';
import type { ClientRepository } from '../clients/client.repository';
import type { StoreRepository } from '../stores/store.repository';
import { AppointmentLifecycleService } from './appointment.lifecycle.service';
import { AppointmentService } from './appointment.service';
import type { AppointmentRepository } from './appointment.repository';
import type { AppointmentStatusRepository } from './appointment.status.repository';
import { AppointmentStatusService } from './appointment-status.service';
import type { Clock } from './appointment.types';
import type { ManicuristDirectory } from './manicurist.directory';

export interface AppointmentsRouterDependencies {
  repository: AppointmentRepository;
  statusRepository: AppointmentStatusRepository;
  clientRepository: ClientRepository;
  serviceRepository: ServiceRepository;
  storeRepository: StoreRepository;
  manicuristDirectory: ManicuristDirectory;
  clock?: Clock;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the `/api/v1/appointments` router with base authentication and role scope.
 *
 * When no authentication middleware is provided, every request fails closed
 * with 401; production supplies the real bearer session middleware.
 *
 * @param dependencies - Appointment repositories, directory port and optional auth.
 * @returns Express router for appointment management.
 */
export function createAppointmentsRouter(dependencies: AppointmentsRouterDependencies): Router {
  const clock = dependencies.clock ?? (() => new Date());
  const service = new AppointmentService({
    repository: dependencies.repository,
    statusRepository: dependencies.statusRepository,
    clientRepository: dependencies.clientRepository,
    serviceRepository: dependencies.serviceRepository,
    storeRepository: dependencies.storeRepository,
    manicuristDirectory: dependencies.manicuristDirectory,
    clock,
  });
  const lifecycle = new AppointmentLifecycleService({
    repository: dependencies.repository,
    statusRepository: dependencies.statusRepository,
    clock,
  });
  const statusService = new AppointmentStatusService(dependencies.statusRepository);
  const authenticate = dependencies.authenticate ?? denyUnauthenticated;
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.use(authenticate);

  router.get('/statuses', async (req, res) => {
    const actor = requireActor(req);
    const statuses = await statusService.list(actor);
    res.status(200).json({ data: statuses });
  });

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
    const appointment = await service.get(actor, req.params.id);
    res.status(200).json({ data: appointment });
  });

  router.patch('/:id', async (req, res) => {
    const actor = requireActor(req);
    const updated = await service.update(actor, req.params.id, req.body);
    res.status(200).json({ data: updated });
  });

  router.post('/:id/approve', async (req, res) => {
    const actor = requireActor(req);
    const approved = await lifecycle.approve(actor, req.params.id);
    res.status(200).json({ data: approved });
  });

  router.post('/:id/reject', async (req, res) => {
    const actor = requireActor(req);
    const rejected = await lifecycle.reject(actor, req.params.id);
    res.status(200).json({ data: rejected });
  });

  router.patch('/:id/status', async (req, res) => {
    const actor = requireActor(req);
    const updated = await lifecycle.changeStatus(actor, req.params.id, req.body);
    res.status(200).json({ data: updated });
  });

  return router;
}
