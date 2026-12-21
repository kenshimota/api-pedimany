import type { Express } from 'express';
import { createApp } from '../../src/app';
import { createAuthenticateMiddleware } from '../../src/auth/authenticate.middleware';
import type { ServiceRepository } from '../../src/catalog/service.repository';
import type { StoreManicuristDirectory } from '../../src/stores/store-manicurist.directory';
import type { StoreVerificationRepository } from '../../src/stores/store.verification.repository';
import { createClientTestEnv } from './clientTestApp';
import type { AuthWorld } from './authWorld';
import { InMemoryServiceRepository } from './fakeServiceRepository';
import { InMemoryStoreVerificationRepository } from './fakeStoreVerificationRepository';
import { InMemoryStoreManicuristDirectory } from './fakeStoreManicuristDirectory';

export interface SuperAdminTestAppOptions {
  verificationRepository?: StoreVerificationRepository;
  serviceRepository?: ServiceRepository;
  manicuristDirectory?: StoreManicuristDirectory;
  clock?: () => Date;
}

/**
 * Builds a test app with real bearer authentication, stores routes and the
 * super-admin store verification router backed by in-memory repositories.
 *
 * @param world - Auth world with users, sessions and stores.
 * @param options - Optional verification repository, catalog fakes and clock.
 * @returns Configured Express application.
 */
export function createSuperAdminTestApp(
  world: AuthWorld,
  options: SuperAdminTestAppOptions = {},
): Express {
  const clock = options.clock ?? (() => world.clock.current);
  const authenticate = createAuthenticateMiddleware({
    userRepository: world.userRepository,
    sessionRepository: world.sessionRepository,
    clock,
  });
  const verificationRepository =
    options.verificationRepository ??
    new InMemoryStoreVerificationRepository(world.storeRepository);
  const serviceRepository = options.serviceRepository ?? new InMemoryServiceRepository();
  const manicuristDirectory = options.manicuristDirectory ?? new InMemoryStoreManicuristDirectory();

  return createApp({
    env: createClientTestEnv(),
    checkDatabase: async () => undefined,
    auth: {
      userRepository: world.userRepository,
      sessionRepository: world.sessionRepository,
      clientRepository: world.clientRepository,
      authenticate,
      clock,
      sessionTtlMs: 60 * 60_000,
    },
    stores: {
      repository: world.storeRepository,
      serviceRepository,
      manicuristDirectory,
      authenticate,
    },
    superAdminStores: {
      repository: world.storeRepository,
      verificationRepository,
      clock,
      authenticate,
    },
  });
}
