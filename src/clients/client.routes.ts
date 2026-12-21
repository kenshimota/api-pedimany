import { Router } from 'express';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { ClientRepository } from './client.repository';
import { ClientService } from './client.service';

export interface ClientsRouterDependencies {
  repository: ClientRepository;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the `/api/v1/clients` router with base authentication and role scope.
 *
 * When no authentication middleware is provided, every request fails closed
 * with 401; production supplies the real bearer session middleware.
 *
 * @param dependencies - Client repository and optional authentication middleware.
 * @returns Express router for client management.
 */
export function createClientsRouter(dependencies: ClientsRouterDependencies): Router {
  const service = new ClientService(dependencies.repository);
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
    const client = await service.get(actor, req.params.id);
    res.status(200).json({ data: client });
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
