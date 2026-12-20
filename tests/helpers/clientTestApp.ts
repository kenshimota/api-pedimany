import type { Express } from 'express';
import { createApp } from '../../src/app';
import type { AuthenticateMiddleware, AuthenticatedActor } from '../../src/auth/actor';
import type { ClientRepository } from '../../src/clients/client.repository';
import { parseEnv, type Env } from '../../src/config/env';

/**
 * Builds a valid environment configuration for client HTTP tests.
 *
 * @returns Test environment configuration.
 */
export function createClientTestEnv(): Env {
  return parseEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:password@localhost:5432/api_test',
    CORS_ORIGINS: 'http://localhost:3000',
  });
}

/**
 * Builds an authenticated actor with admin defaults for tests.
 *
 * @param overrides - Actor fields that override defaults.
 * @returns Test actor.
 */
export function buildActor(overrides: Partial<AuthenticatedActor> = {}): AuthenticatedActor {
  return {
    id: 1,
    roles: ['admin'],
    storeId: null,
    clientIds: [],
    ...overrides,
  };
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
 * Builds the Express app with the provided repository and optional actor.
 *
 * Passing null as actor leaves the default fail-closed middleware in place.
 *
 * @param repository - Fake or real client repository.
 * @param actor - Test actor, or null to test default authentication denial.
 * @returns Configured Express application.
 */
export function createClientTestApp(
  repository: ClientRepository,
  actor: AuthenticatedActor | null = buildActor(),
): Express {
  return createApp({
    env: createClientTestEnv(),
    checkDatabase: async () => undefined,
    clients:
      actor === null ? { repository } : { repository, authenticate: createActorMiddleware(actor) },
  });
}
