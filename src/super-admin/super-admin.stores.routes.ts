import { Router } from 'express';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { StoreRepository } from '../stores/store.repository';
import type { StoreVerificationRepository } from '../stores/store.verification.repository';
import { SuperAdminStoresService } from './super-admin.stores.service';

export interface SuperAdminStoresRouterDependencies {
  repository: StoreRepository;
  verificationRepository: StoreVerificationRepository;
  clock?: () => Date;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the `/api/v1/super-admin/stores` platform verification router.
 *
 * When no authentication middleware is provided, every request fails closed
 * with 401; production supplies the real bearer session middleware.
 *
 * @param dependencies - Store/verification repositories, clock and optional auth.
 * @returns Express router restricted to active super_admin actors.
 */
export function createSuperAdminStoresRouter(
  dependencies: SuperAdminStoresRouterDependencies,
): Router {
  const service = new SuperAdminStoresService({
    repository: dependencies.repository,
    verificationRepository: dependencies.verificationRepository,
    clock: dependencies.clock,
  });
  const authenticate = dependencies.authenticate ?? denyUnauthenticated;
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.use(authenticate);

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

  router.patch('/:id/verification', async (req, res) => {
    const actor = requireActor(req);
    const updated = await service.updateVerification(actor, req.params.id, req.body);
    res.status(200).json({ data: updated });
  });

  return router;
}
