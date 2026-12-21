import type { Express } from 'express';
import { createApp } from '../../src/app';
import type { AppointmentRepository } from '../../src/appointments/appointment.repository';
import type { AppointmentStatusRepository } from '../../src/appointments/appointment.status.repository';
import type { Clock } from '../../src/appointments/appointment.types';
import type { ManicuristDirectory } from '../../src/appointments/manicurist.directory';
import type { AuthenticateMiddleware, AuthenticatedActor } from '../../src/auth/actor';
import type { ServiceRepository } from '../../src/catalog/service.repository';
import type { ClientRepository } from '../../src/clients/client.repository';
import type { StoreRepository } from '../../src/stores/store.repository';
import { buildActor, createClientTestEnv } from './clientTestApp';

export interface AppointmentTestAppDependencies {
  repository: AppointmentRepository;
  statusRepository: AppointmentStatusRepository;
  clientRepository: ClientRepository;
  serviceRepository: ServiceRepository;
  storeRepository: StoreRepository;
  manicuristDirectory: ManicuristDirectory;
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
 * Builds the Express app with appointment dependencies and an optional actor.
 *
 * Passing null as actor leaves the default fail-closed middleware in place.
 *
 * @param dependencies - Appointment test repositories, directory, clock and actor.
 * @returns Configured Express application.
 */
export function createAppointmentTestApp(dependencies: AppointmentTestAppDependencies): Express {
  const actor = dependencies.actor === undefined ? buildActor() : dependencies.actor;
  const authenticate = actor === null ? undefined : createActorMiddleware(actor);
  const appointmentDeps = {
    repository: dependencies.repository,
    statusRepository: dependencies.statusRepository,
    clientRepository: dependencies.clientRepository,
    serviceRepository: dependencies.serviceRepository,
    storeRepository: dependencies.storeRepository,
    manicuristDirectory: dependencies.manicuristDirectory,
    clock: dependencies.clock,
    ...(authenticate ? { authenticate } : {}),
  };
  const statusDeps = {
    repository: dependencies.statusRepository,
    ...(authenticate ? { authenticate } : {}),
  };

  return createApp({
    env: createClientTestEnv(),
    checkDatabase: async () => undefined,
    appointments: appointmentDeps,
    appointmentStatuses: statusDeps,
  });
}
