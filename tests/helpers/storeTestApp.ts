import type { Express } from 'express';
import { createApp } from '../../src/app';
import type { AuthenticateMiddleware, AuthenticatedActor } from '../../src/auth/actor';
import type { ServiceRepository } from '../../src/catalog/service.repository';
import type { StoreRepository } from '../../src/stores/store.repository';
import type { StoreManicuristDirectory } from '../../src/stores/store-manicurist.directory';
import { buildActor, createClientTestEnv } from './clientTestApp';

export interface StoreTestAppDependencies {
  storeRepository: StoreRepository;
  serviceRepository: ServiceRepository;
  manicuristDirectory: StoreManicuristDirectory;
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
 * Builds the Express app with store dependencies and an optional actor.
 *
 * Passing null as actor leaves the default fail-closed middleware in place.
 *
 * @param dependencies - Store repositories, manicurist directory and actor.
 * @returns Configured Express application.
 */
export function createStoreTestApp(dependencies: StoreTestAppDependencies): Express {
  const actor = dependencies.actor === undefined ? buildActor() : dependencies.actor;
  const authenticate = actor === null ? undefined : createActorMiddleware(actor);
  const auth = authenticate ? { authenticate } : {};

  return createApp({
    env: createClientTestEnv(),
    checkDatabase: async () => undefined,
    stores: {
      repository: dependencies.storeRepository,
      serviceRepository: dependencies.serviceRepository,
      manicuristDirectory: dependencies.manicuristDirectory,
      ...auth,
    },
  });
}
