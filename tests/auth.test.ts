import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createAuthTestApp, createAuthWorld, loginToken } from './helpers/authWorld';

/**
 * Asserts that a JSON response never exposes password hash fields.
 *
 * @param value - Response body to inspect.
 */
function assertNoPasswordHash(value: unknown): void {
  const text = JSON.stringify(value);
  assert.equal(text.includes('passwordHash'), false);
  assert.equal(text.includes('password_hash'), false);
}

test('login returns an opaque token and safe profile, and me loads roles and links', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const response = await request(app).post('/api/v1/auth/login').send({
    email: '  ADMIN@example.com ',
    password: 'Admin1234',
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.ok(typeof response.body.data.token === 'string');
  assert.ok(response.body.data.token.length >= 32);
  assert.deepEqual(response.body.data.user.roles, ['admin']);
  assert.equal(response.body.data.user.storeId, null);
  assert.equal(response.body.data.user.store_id, null);
  assertNoPasswordHash(response.body);

  const session = [...world.sessionRepository.records.values()][0];
  assert.ok(session);
  assert.notEqual(session.tokenHash, response.body.data.token);

  const me = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${response.body.data.token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.data.id, 1);
  assert.deepEqual(me.body.data.roles, ['admin']);
  assert.deepEqual(me.body.data.userClients, []);
  assertNoPasswordHash(me.body);

  const clientLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'clienta@example.com', password: 'Client1234' });
  assert.equal(clientLogin.status, 200);
  const clientMe = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${clientLogin.body.data.token}`);
  assert.deepEqual(clientMe.body.data.roles, ['client']);
  assert.equal(clientMe.body.data.storeId, null);
  assert.deepEqual(
    clientMe.body.data.userClients.map((link: { clientId: number }) => link.clientId),
    [30],
  );
  assertNoPasswordHash(clientMe.body);
});

test('protected auth routes fail closed without a valid, non-expired session', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world, { sessionTtlMs: 1_000 });

  assert.equal((await request(app).get('/api/v1/auth/me')).status, 401);
  assert.equal(
    (await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer malformed')).status,
    401,
  );
  assert.equal(
    (
      await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${'a'.repeat(43)}`)
    ).status,
    401,
  );
  const token = await loginToken(app, 'mani@example.com', 'Mani1234');
  assert.equal(
    (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`)).status,
    200,
  );

  world.clock.current = new Date(world.clock.current.getTime() + 2_000);
  const expired = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
  assert.equal(expired.status, 401);
});

test('invalid credentials and inactive users receive the same generic 401', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);

  const wrongPassword = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@example.com', password: 'Wrong1234' });
  assert.equal(wrongPassword.status, 401);
  assert.equal(wrongPassword.body.error.code, 'INVALID_CREDENTIALS');

  const unknown = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'nobody@example.com', password: 'Wrong1234' });
  assert.equal(unknown.status, 401);
  assert.equal(unknown.body.error.code, 'INVALID_CREDENTIALS');

  await world.userRepository.deactivate(30);
  const inactive = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'clienta@example.com', password: 'Client1234' });
  assert.equal(inactive.status, 401);
  assert.equal(inactive.body.error.code, 'INVALID_CREDENTIALS');
});

test('login is rate limited after repeated failed attempts', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@example.com', password: `Wrong${attempt}xx` });
    assert.equal(response.status, 401);
  }

  const blocked = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@example.com', password: 'Admin1234' });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, 'TOO_MANY_ATTEMPTS');
  assert.match(blocked.headers['retry-after'] ?? '', /^\d+$/);

  const otherUser = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'mani@example.com', password: 'Mani1234' });
  assert.equal(otherUser.status, 200);
});

test('logout revokes the current session token', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const token = await loginToken(app, 'admin@example.com', 'Admin1234');
  const auth = { Authorization: `Bearer ${token}` };

  const logout = await request(app).post('/api/v1/auth/logout').set(auth);
  assert.equal(logout.status, 200);
  assert.equal(logout.body.data.loggedOut, true);

  assert.equal((await request(app).get('/api/v1/auth/me').set(auth)).status, 401);
  assert.equal((await request(app).post('/api/v1/auth/logout').set(auth)).status, 401);
  assert.equal((await request(app).post('/api/v1/auth/logout')).status, 401);
});

test('login validation rejects unknown fields and missing credentials', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);

  assert.equal((await request(app).post('/api/v1/auth/login').send({})).status, 400);
  assert.equal(
    (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'admin@example.com', password: 'Admin1234', extra: true })
    ).status,
    400,
  );
  assert.equal(
    (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'not-an-email', password: 'Admin1234' })
    ).status,
    400,
  );
});
