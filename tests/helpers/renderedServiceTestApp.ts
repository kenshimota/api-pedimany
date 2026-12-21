import type { Express } from 'express';
import type { AppointmentRepository } from '../../src/appointments/appointment.repository';
import type { AuthenticateMiddleware, AuthenticatedActor } from '../../src/auth/actor';
import type { Clock } from '../../src/billing/billing.types';
import type { PaymentMethodRepository } from '../../src/billing/payment-method.repository';
import type { PaymentStatusRepository } from '../../src/billing/payment-status.repository';
import type { RenderedServiceRepository } from '../../src/billing/rendered-service.repository';
import type { ServiceRepository } from '../../src/catalog/service.repository';
import type { ClientRepository } from '../../src/clients/client.repository';
import { createApp } from '../../src/app';
import { buildActor, createClientTestEnv } from './clientTestApp';

export interface RenderedServiceTestAppDependencies {
  repository: RenderedServiceRepository;
  statusRepository: PaymentStatusRepository;
  methodRepository: PaymentMethodRepository;
  clientRepository: ClientRepository;
  serviceRepository: ServiceRepository;
  appointmentRepository: AppointmentRepository;
  clock?: Clock;
  actor?: AuthenticatedActor | null;
}

/**
 * Builds a middleware that attaches the provided actor to each request.
 *
 * @param actor - Actor to attach.
 * @returns Authentication middleware for tests.
 */
function createActorMiddleware(actor: AuthenticatedActor): AuthenticateMiddleware {
  return (req, _res, next) => {
    req.actor = actor;
    next();
  };
}

/**
 * Builds the Express app with billing dependencies and an optional actor.
 *
 * Passing null as actor leaves the default fail-closed middleware in place.
 *
 * @param dependencies - Billing test repositories, clock and actor.
 * @returns Configured Express application.
 */
export function createRenderedServiceTestApp(
  dependencies: RenderedServiceTestAppDependencies,
): Express {
  const actor = dependencies.actor === undefined ? buildActor() : dependencies.actor;
  const authenticate = actor === null ? undefined : createActorMiddleware(actor);
  const auth = authenticate ? { authenticate } : {};

  return createApp({
    env: createClientTestEnv(),
    checkDatabase: async () => undefined,
    renderedServices: {
      repository: dependencies.repository,
      statusRepository: dependencies.statusRepository,
      methodRepository: dependencies.methodRepository,
      clientRepository: dependencies.clientRepository,
      serviceRepository: dependencies.serviceRepository,
      appointmentRepository: dependencies.appointmentRepository,
      clock: dependencies.clock,
      ...auth,
    },
    paymentStatuses: {
      repository: dependencies.statusRepository,
      ...auth,
    },
    paymentMethods: {
      repository: dependencies.methodRepository,
      ...auth,
    },
  });
}
