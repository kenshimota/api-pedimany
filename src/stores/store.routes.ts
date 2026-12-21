import { Router } from 'express';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { ServiceRepository } from '../catalog/service.repository';
import { StoreService } from './store.service';
import type { StoreRepository } from './store.repository';
import type { StoreManicuristDirectory } from './store-manicurist.directory';

export interface StoresRouterDependencies {
  repository: StoreRepository;
  serviceRepository: ServiceRepository;
  manicuristDirectory: StoreManicuristDirectory;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the `/api/v1/stores` router with base authentication and role scope.
 *
 * When no authentication middleware is provided, every request fails closed
 * with 401; production supplies the real bearer session middleware.
 *
 * @param dependencies - Store, service repositories, manicurist port and optional auth.
 * @returns Express router for store management and active store exposure.
 */
export function createStoresRouter(dependencies: StoresRouterDependencies): Router {
  const service = new StoreService({
    repository: dependencies.repository,
    serviceRepository: dependencies.serviceRepository,
    manicuristDirectory: dependencies.manicuristDirectory,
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

  router.get('/:id/manicurists', async (req, res) => {
    const actor = requireActor(req);
    const manicurists = await service.listManicurists(actor, req.params.id);
    res.status(200).json({ data: manicurists });
  });

  router.get('/:id/services', async (req, res) => {
    const actor = requireActor(req);
    const services = await service.listServices(actor, req.params.id);
    res.status(200).json({ data: services });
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
