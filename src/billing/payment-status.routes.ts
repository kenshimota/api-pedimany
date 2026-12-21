import { Router } from 'express';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { PaymentStatusRepository } from './payment-status.repository';
import { PaymentStatusService } from './payment-catalog.service';

export interface PaymentStatusesRouterDependencies {
  repository: PaymentStatusRepository;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the read-only `/api/v1/payment-statuses` router.
 *
 * @param dependencies - Payment status repository and optional authentication middleware.
 * @returns Express router for the payment status catalog.
 */
export function createPaymentStatusesRouter(
  dependencies: PaymentStatusesRouterDependencies,
): Router {
  const service = new PaymentStatusService(dependencies.repository);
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
