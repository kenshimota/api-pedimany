import assert from 'node:assert/strict';
import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createAuthenticateMiddleware } from '../../src/auth/authenticate.middleware';
import { hashPassword } from '../../src/auth/password';
import type { AuthRateLimiters } from '../../src/auth/auth.service';
import type { ClientRepository } from '../../src/clients/client.repository';
import type { UpcomingAppointmentChecker } from '../../src/users/upcoming-appointment.checker';
import { createClientTestEnv } from './clientTestApp';
import { InMemoryClientRepository } from './fakeClientRepository';
import { InMemorySessionRepository } from './fakeSessionRepository';
import { InMemoryStoreRepository } from './fakeStoreRepository';
import { InMemoryUpcomingAppointmentChecker } from './fakeUpcomingAppointmentChecker';
import { InMemoryUserRepository } from './fakeUserRepository';

const TEST_BCRYPT_ROUNDS = 4;

export interface AuthWorld {
  userRepository: InMemoryUserRepository;
  sessionRepository: InMemorySessionRepository;
  clientRepository: InMemoryClientRepository;
  storeRepository: InMemoryStoreRepository;
  upcomingAppointmentChecker: InMemoryUpcomingAppointmentChecker;
  clock: { current: Date };
  passwordHashes: {
    admin: string;
    manicurist: string;
    client: string;
  };
}

export interface AuthTestAppOptions {
  clock?: () => Date;
  sessionTtlMs?: number;
  rateLimiters?: Partial<AuthRateLimiters>;
  withClientsRoute?: boolean;
  upcomingAppointmentChecker?: UpcomingAppointmentChecker;
}

/**
 * Hashes a fixture password with a low bcrypt cost for fast tests.
 *
 * @param password - Plain-text fixture password.
 * @returns Bcrypt hash.
 */
export async function hashTestPassword(password: string): Promise<string> {
  return hashPassword(password, TEST_BCRYPT_ROUNDS);
}

/**
 * Logs in a user and returns the raw bearer token.
 *
 * @param app - Express app under test.
 * @param email - User email.
 * @param password - Plain-text password.
 * @returns Raw bearer token.
 */
export async function loginToken(app: Express, email: string, password: string): Promise<string> {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  assert.equal(response.status, 200);
  return response.body.data.token as string;
}

/**
 * Logs in a user and returns the bearer authorization header object.
 *
 * @param app - Express app under test.
 * @param email - User email.
 * @param password - Plain-text password.
 * @returns Authorization header map.
 */
export async function authHeader(
  app: Express,
  email: string,
  password: string,
): Promise<{ Authorization: string }> {
  const token = await loginToken(app, email, password);
  return { Authorization: `Bearer ${token}` };
}

/**
 * Builds an in-memory world with stores, clients and seeded users.
 *
 * @returns Initialized auth test world.
 */
export async function createAuthWorld(): Promise<AuthWorld> {
  const storeRepository = new InMemoryStoreRepository();
  storeRepository.seedStore({ id: 1, name: 'Centro' });
  storeRepository.seedStore({ id: 2, name: 'Norte' });

  const clientRepository = new InMemoryClientRepository();
  clientRepository.seedClient({
    id: 10,
    storeId: 1,
    fullName: 'Ana Clienta',
    phone: '5511111111',
    email: 'ana@example.com',
  });
  clientRepository.seedClient({
    id: 20,
    storeId: 2,
    fullName: 'Ana Norte',
    phone: '5522222222',
    email: 'ana@example.com',
  });
  clientRepository.seedClient({
    id: 30,
    storeId: 1,
    fullName: 'Otra Clienta',
    phone: '5533333333',
    email: 'otra@example.com',
  });

  const userRepository = new InMemoryUserRepository(clientRepository.records);
  const sessionRepository = new InMemorySessionRepository();
  const upcomingAppointmentChecker = new InMemoryUpcomingAppointmentChecker();
  const clock = { current: new Date('2026-06-01T12:00:00.000Z') };
  const passwordHashes = {
    admin: await hashTestPassword('Admin1234'),
    manicurist: await hashTestPassword('Mani1234'),
    client: await hashTestPassword('Client1234'),
  };

  userRepository.seedUser({
    id: 1,
    storeId: null,
    fullName: 'Admin Global',
    email: 'admin@example.com',
    passwordHash: passwordHashes.admin,
    roles: ['admin'],
  });
  userRepository.seedUser({
    id: 2,
    storeId: null,
    fullName: 'Admin Dos',
    email: 'admin2@example.com',
    passwordHash: passwordHashes.admin,
    roles: ['admin'],
  });
  userRepository.seedUser({
    id: 10,
    storeId: 1,
    fullName: 'Mani Centro',
    email: 'mani@example.com',
    passwordHash: passwordHashes.manicurist,
    roles: ['manicurist'],
  });
  userRepository.seedUser({
    id: 20,
    storeId: 2,
    fullName: 'Mani Norte',
    email: 'mani2@example.com',
    passwordHash: passwordHashes.manicurist,
    roles: ['manicurist'],
  });
  userRepository.seedUser({
    id: 30,
    storeId: null,
    fullName: 'Clienta Usuaria',
    email: 'clienta@example.com',
    passwordHash: passwordHashes.client,
    roles: ['client'],
    clientIds: [30],
  });
  userRepository.seedUser({
    id: 99,
    storeId: null,
    fullName: 'Super Admin',
    email: 'super@example.com',
    passwordHash: passwordHashes.admin,
    roles: ['super_admin'],
  });

  return {
    userRepository,
    sessionRepository,
    clientRepository,
    storeRepository,
    upcomingAppointmentChecker,
    clock,
    passwordHashes,
  };
}

/**
 * Builds a test Express app with auth and users routers plus real middleware.
 *
 * @param world - In-memory auth world.
 * @param options - Clock, TTL, rate limiter and optional route flags.
 * @returns Configured Express application.
 */
export function createAuthTestApp(world: AuthWorld, options: AuthTestAppOptions = {}): Express {
  const clock = options.clock ?? (() => world.clock.current);
  const authenticate = createAuthenticateMiddleware({
    userRepository: world.userRepository,
    sessionRepository: world.sessionRepository,
    clock,
  });
  const clientDependency: { repository: ClientRepository; authenticate: typeof authenticate } = {
    repository: world.clientRepository,
    authenticate,
  };

  return createApp({
    env: createClientTestEnv(),
    checkDatabase: async () => undefined,
    auth: {
      userRepository: world.userRepository,
      sessionRepository: world.sessionRepository,
      clientRepository: world.clientRepository,
      authenticate,
      clock,
      sessionTtlMs: options.sessionTtlMs,
      rateLimiters: options.rateLimiters,
    },
    users: {
      userRepository: world.userRepository,
      storeRepository: world.storeRepository,
      clientRepository: world.clientRepository,
      sessionRepository: world.sessionRepository,
      upcomingAppointmentChecker:
        options.upcomingAppointmentChecker ?? world.upcomingAppointmentChecker,
      clock,
      authenticate,
    },
    clients: options.withClientsRoute ? clientDependency : undefined,
  });
}
