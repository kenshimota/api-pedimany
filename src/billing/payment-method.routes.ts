import { Router } from 'express';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { PaymentMethodRepository } from './payment-method.repository';
import { PaymentMethodService } from './payment-catalog.service';

export interface PaymentMethodsRouterDependencies {
  repository: PaymentMethodRepository;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the read-only `/api/v1/payment-methods` router.
 *
 * @param dependencies - Payment method repository and optional authentication middleware.
 * @returns Express router for the payment method catalog.
 */
export function createPaymentMethodsRouter(dependencies: PaymentMethodsRouterDependencies): Router {
  const service = new PaymentMethodService(dependencies.repository);
  const authenticate = dependencies.authenticate ?? denyUnauthenticated;
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.use(authenticate);

  router.get('/', async (req, res) => {
    const actor = requireActor(req);
    const methods = await service.list(actor);
    res.status(200).json({ data: methods });
  });

  return router;
}
