import { Router } from 'express';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { ServiceCategoryRepository } from './category.repository';
import { ServiceCategoryService } from './category.service';

export interface ServiceCategoriesRouterDependencies {
  repository: ServiceCategoryRepository;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the `/api/v1/service-categories` router with base authentication.
 *
 * When no authentication middleware is provided, every request fails closed
 * with 401; production supplies the real bearer session middleware.
 *
 * @param dependencies - Category repository and optional authentication middleware.
 * @returns Express router for service category management.
 */
export function createServiceCategoriesRouter(
  dependencies: ServiceCategoriesRouterDependencies,
): Router {
  const service = new ServiceCategoryService(dependencies.repository);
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
    const category = await service.get(actor, req.params.id);
    res.status(200).json({ data: category });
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
