import type { Express } from 'express';
import { createApp } from '../../src/app';
import type { AuthenticateMiddleware, AuthenticatedActor } from '../../src/auth/actor';
import type { ServiceCategoryRepository } from '../../src/catalog/category.repository';
import type { ServiceRepository } from '../../src/catalog/service.repository';
import { buildActor, createClientTestEnv } from './clientTestApp';

export interface CatalogTestRepositories {
  categoryRepository: ServiceCategoryRepository;
  serviceRepository: ServiceRepository;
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
 * Builds the Express app with catalog repositories and an optional actor.
 *
 * Passing null as actor leaves the default fail-closed middleware in place.
 *
 * @param repositories - Fake or real category and service repositories.
 * @param actor - Test actor, or null to test default authentication denial.
 * @returns Configured Express application.
 */
export function createCatalogTestApp(
  repositories: CatalogTestRepositories,
  actor: AuthenticatedActor | null = buildActor(),
): Express {
  const authenticate = actor === null ? undefined : createActorMiddleware(actor);

  return createApp({
    env: createClientTestEnv(),
    checkDatabase: async () => undefined,
    serviceCategories:
      authenticate === undefined
        ? { repository: repositories.categoryRepository }
        : { repository: repositories.categoryRepository, authenticate },
    services:
      authenticate === undefined
        ? { repository: repositories.serviceRepository }
        : { repository: repositories.serviceRepository, authenticate },
  });
}
