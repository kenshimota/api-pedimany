import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { AuthService } from '../src/auth/auth.service';
import { InMemoryAttemptRateLimiter } from '../src/auth/rate-limiter';
import { createAuthTestApp, createAuthWorld } from './helpers/authWorld';

test('login limits attempts per IP across different accounts', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world, {
    rateLimiters: {
      loginIp: new InMemoryAttemptRateLimiter({ maxAttempts: 2, windowMs: 60_000 }),
    },
  });

  for (const email of ['mani@example.com', 'mani2@example.com']) {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'Wrong1234' });
    assert.equal(response.status, 401);
  }

  const blocked = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'clienta@example.com', password: 'Wrong1234' });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, 'TOO_MANY_ATTEMPTS');
  assert.match(blocked.headers['retry-after'] ?? '', /^\d+$/);
  assert.ok(Number(blocked.headers['retry-after']) >= 1);
});

test('login limits attempts per account across different client IPs', async () => {
  const world = await createAuthWorld();
  const service = new AuthService({
    userRepository: world.userRepository,
    sessionRepository: world.sessionRepository,
    clientRepository: world.clientRepository,
  });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    await assert.rejects(
      () => service.login({ email: 'admin@example.com', password: 'Wrong1234' }, `ip-${attempt}`),
      (error: { status?: number }) => error.status === 401,
    );
  }

  await assert.rejects(
    () => service.login({ email: 'admin@example.com', password: 'Admin1234' }, 'ip-other'),
    (error: { status?: number; headers?: Record<string, string> }) =>
      error.status === 429 && /^\d+$/.test(error.headers?.['Retry-After'] ?? ''),
  );

  const otherAccount = await service.login(
    { email: 'mani@example.com', password: 'Mani1234' },
    'ip-other',
  );
  assert.ok(otherAccount.token);
});

test('concurrent login attempts reserve atomically and respect the limit', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world, {
    rateLimiters: {
      loginAccount: new InMemoryAttemptRateLimiter({ maxAttempts: 3, windowMs: 60_000 }),
    },
  });

  const responses = await Promise.all(
    Array.from({ length: 6 }, (_, index) =>
      request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'admin@example.com', password: `Wrong${index}xx` }),
    ),
  );
  const statuses = responses.map((response) => response.status).sort((a, b) => a - b);
  assert.deepEqual(statuses, [401, 401, 401, 429, 429, 429]);

  const blocked = responses.find((response) => response.status === 429);
  assert.ok(blocked);
  assert.match(blocked.headers['retry-after'] ?? '', /^\d+$/);
});
