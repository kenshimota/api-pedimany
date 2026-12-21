import { Router } from 'express';
import type { AppointmentRepository } from '../appointments/appointment.repository';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from '../auth/actor';
import type { ServiceRepository } from '../catalog/service.repository';
import type { ClientRepository } from '../clients/client.repository';
import type { Clock } from './billing.types';
import type { PaymentMethodRepository } from './payment-method.repository';
import type { PaymentStatusRepository } from './payment-status.repository';
import type { RenderedServiceRepository } from './rendered-service.repository';
import { RenderedServicePaymentService } from './rendered-service.payment.service';
import { RenderedServiceService } from './rendered-service.service';

export interface RenderedServicesRouterDependencies {
  repository: RenderedServiceRepository;
  statusRepository: PaymentStatusRepository;
  methodRepository: PaymentMethodRepository;
  clientRepository: ClientRepository;
  serviceRepository: ServiceRepository;
  appointmentRepository: AppointmentRepository;
  clock?: Clock;
  authenticate?: AuthenticateMiddleware;
}

/**
 * Builds the `/api/v1/rendered-services` router with authentication and role scope.
 *
 * When no authentication middleware is provided, every request fails closed
 * with 401; production supplies the real bearer session middleware.
 *
 * @param dependencies - Billing repositories, clock and optional authentication middleware.
 * @returns Express router for rendered services and payments.
 */
export function createRenderedServicesRouter(
  dependencies: RenderedServicesRouterDependencies,
): Router {
  const clock = dependencies.clock ?? (() => new Date());
  const service = new RenderedServiceService({
    repository: dependencies.repository,
    statusRepository: dependencies.statusRepository,
    methodRepository: dependencies.methodRepository,
    clientRepository: dependencies.clientRepository,
    serviceRepository: dependencies.serviceRepository,
    appointmentRepository: dependencies.appointmentRepository,
    clock,
  });
  const paymentService = new RenderedServicePaymentService({
    repository: dependencies.repository,
    statusRepository: dependencies.statusRepository,
    methodRepository: dependencies.methodRepository,
    clock,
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

  router.get('/:id/payments', async (req, res) => {
    const actor = requireActor(req);
    const result = await paymentService.listPayments(actor, req.params.id, req.query);
    res.status(200).json(result);
  });

  router.post('/:id/payments', async (req, res) => {
    const actor = requireActor(req);
    const result = await paymentService.addPayment(actor, req.params.id, req.body);
    res.status(201).json({ data: result });
  });

  router.get('/:id', async (req, res) => {
    const actor = requireActor(req);
    const detail = await service.get(actor, req.params.id);
    res.status(200).json({ data: detail });
  });

  return router;
}
