import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { authHeader, createAuthTestApp, createAuthWorld } from './helpers/authWorld';

test('client registration rejects records without email and already-linked records', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  world.clientRepository.seedClient({
    id: 15,
    storeId: 1,
    fullName: 'Sin Email',
    phone: '5588888888',
    email: null,
  });

  const noEmail = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: 'Sin Email',
      email: 'sinemail@example.com',
      password: 'Client1234',
      clientLinks: [{ clientId: 15, phone: '5588888888' }],
    });
  assert.equal(noEmail.status, 400);
  assert.equal(noEmail.body.error.code, 'INVALID_CLIENT_LINK');

  const linked = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: 'Otra Clienta',
      email: 'otra@example.com',
      password: 'Client1234',
      clientLinks: [{ clientId: 30, phone: '5533333333' }],
    });
  assert.equal(linked.status, 400);
  assert.equal(linked.body.error.code, 'INVALID_CLIENT_LINK');
});

test('admin client links reject active conflicts but allow the same user link', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');

  const conflict = await request(app)
    .post('/api/v1/users')
    .set(admin)
    .send({
      fullName: 'Clienta Nueva',
      email: 'nueva@example.com',
      password: 'Client1234',
      roles: ['client'],
      clientIds: [30],
    });
  assert.equal(conflict.status, 400);
  assert.equal(conflict.body.error.code, 'VALIDATION_ERROR');

  const sameUser = await request(app)
    .patch('/api/v1/users/30')
    .set(admin)
    .send({ clientIds: [30] });
  assert.equal(sameUser.status, 200);
  assert.deepEqual(
    sameUser.body.data.userClients.map((link: { clientId: number }) => link.clientId),
    [30],
  );
});

test('client registration is rate limited per IP with Retry-After', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await request(app).post('/api/v1/auth/register').send({});
    assert.equal(response.status, 400);
  }

  const blocked = await request(app).post('/api/v1/auth/register').send({});
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, 'TOO_MANY_ATTEMPTS');
  assert.match(blocked.headers['retry-after'] ?? '', /^\d+$/);
  assert.ok(Number(blocked.headers['retry-after']) >= 1);
});
