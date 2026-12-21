import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createAuthTestApp, createAuthWorld } from './helpers/authWorld';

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

test('client registration links verified clients across stores and creates a client profile', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const payload = {
    fullName: '  Ana Clienta ',
    email: 'ana@example.com',
    password: 'Client1234',
    clientLinks: [
      { clientId: 10, phone: '5511111111' },
      { clientId: 20, phone: '55 2222 2222' },
    ],
  };

  const created = await request(app).post('/api/v1/auth/register').send(payload);
  assert.equal(created.status, 201);
  assert.deepEqual(created.body.data.roles, ['client']);
  assert.equal(created.body.data.storeId, null);
  assert.equal(created.body.data.userClients.length, 2);
  assertNoPasswordHash(created.body);

  const stored = [...world.userRepository.records.values()].find(
    (user) => user.email === 'ana@example.com',
  );
  assert.ok(stored);
  assert.notEqual(stored.passwordHash, 'Client1234');
  assert.equal(stored.storeId, null);

  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'ana@example.com', password: 'Client1234' });
  assert.equal(login.status, 200);
  const linked = await request(app)
    .get('/api/v1/auth/clients')
    .set('Authorization', `Bearer ${login.body.data.token}`);
  assert.equal(linked.status, 200);
  assert.deepEqual(
    linked.body.data.map((client: { clientId: number }) => client.clientId).sort(),
    [10, 20],
  );
  assert.equal(JSON.stringify(linked.body).includes('notes'), false);
});

test('client registration rejects privilege fields and mismatched links', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const payload = {
    fullName: 'Ana Clienta',
    email: 'ana@example.com',
    password: 'Client1234',
    clientLinks: [
      { clientId: 10, phone: '5511111111' },
      { clientId: 20, phone: '5522222222' },
    ],
  };

  assert.equal(
    (
      await request(app)
        .post('/api/v1/auth/register')
        .send({ ...payload, roles: ['admin'] })
    ).status,
    400,
  );
  assert.equal(
    (
      await request(app)
        .post('/api/v1/auth/register')
        .send({ ...payload, storeId: 1 })
    ).status,
    400,
  );

  const wrongPhone = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: 'Otra',
      email: 'otra@example.com',
      password: 'Client1234',
      clientLinks: [{ clientId: 30, phone: '5599999999' }],
    });
  assert.equal(wrongPhone.status, 400);
  assert.equal(wrongPhone.body.error.code, 'INVALID_CLIENT_LINK');

  const wrongEmail = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: 'Otra',
      email: 'otra@example.com',
      password: 'Client1234',
      clientLinks: [{ clientId: 10, phone: '5511111111' }],
    });
  assert.equal(wrongEmail.status, 400);
  assert.equal(wrongEmail.body.error.code, 'INVALID_CLIENT_LINK');
});

test('client registration rejects duplicate email and two clients from the same store', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  world.clientRepository.seedClient({
    id: 13,
    storeId: 1,
    fullName: 'Duplicada Uno',
    phone: '5566666666',
    email: 'dup@example.com',
  });
  world.clientRepository.seedClient({
    id: 14,
    storeId: 2,
    fullName: 'Duplicada Dos',
    phone: '5577777777',
    email: 'dup@example.com',
  });
  assert.equal(
    (
      await request(app)
        .post('/api/v1/auth/register')
        .send({
          fullName: 'Duplicada',
          email: 'dup@example.com',
          password: 'Client1234',
          clientLinks: [{ clientId: 13, phone: '5566666666' }],
        })
    ).status,
    201,
  );
  const duplicateEmail = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: 'Duplicada',
      email: 'dup@example.com',
      password: 'Client1234',
      clientLinks: [{ clientId: 14, phone: '5577777777' }],
    });
  assert.equal(duplicateEmail.status, 409);
  assert.equal(duplicateEmail.body.error.code, 'EMAIL_ALREADY_REGISTERED');

  world.clientRepository.seedClient({
    id: 11,
    storeId: 1,
    fullName: 'Lucía Centro A',
    phone: '5544444444',
    email: 'lucia@example.com',
  });
  world.clientRepository.seedClient({
    id: 12,
    storeId: 1,
    fullName: 'Lucía Centro B',
    phone: '5555555555',
    email: 'lucia@example.com',
  });
  const sameStore = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: 'Lucía',
      email: 'lucia@example.com',
      password: 'Client1234',
      clientLinks: [
        { clientId: 11, phone: '5544444444' },
        { clientId: 12, phone: '5555555555' },
      ],
    });
  assert.equal(sameStore.status, 400);
  assert.equal(sameStore.body.error.code, 'VALIDATION_ERROR');
});
