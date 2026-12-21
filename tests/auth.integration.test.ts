import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createAuthTestApp, createAuthWorld } from './helpers/authWorld';

/**
 * Logs in a user and returns the bearer authorization header object.
 *
 * @param app - Express app under test.
 * @param email - User email.
 * @param password - Plain-text password.
 * @returns Authorization header map.
 */
async function authHeader(
  app: ReturnType<typeof createAuthTestApp>,
  email: string,
  password: string,
): Promise<{ Authorization: string }> {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  assert.equal(response.status, 200);
  return { Authorization: `Bearer ${response.body.data.token}` };
}

test('real authentication middleware protects existing business routers', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world, { withClientsRoute: true });

  const anonymous = await request(app).get('/api/v1/clients');
  assert.equal(anonymous.status, 401);
  assert.equal(anonymous.body.error.code, 'UNAUTHORIZED');
  assert.equal(anonymous.headers['cache-control'], 'no-store');

  const forged = await request(app)
    .get('/api/v1/clients')
    .set('Authorization', 'Bearer invalid-token-value-that-is-long-enough');
  assert.equal(forged.status, 401);

  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');
  const adminList = await request(app).get('/api/v1/clients').set(admin);
  assert.equal(adminList.status, 200);
  assert.equal(adminList.body.pagination.total, 3);

  const manicurist = await authHeader(app, 'mani@example.com', 'Mani1234');
  const storeList = await request(app).get('/api/v1/clients').set(manicurist);
  assert.equal(storeList.status, 200);
  assert.equal(storeList.body.pagination.total, 2);
  assert.ok(storeList.body.data.every((client: { storeId: number }) => client.storeId === 1));

  const client = await authHeader(app, 'clienta@example.com', 'Client1234');
  const ownList = await request(app).get('/api/v1/clients').set(client);
  assert.equal(ownList.status, 200);
  assert.deepEqual(
    ownList.body.data.map((record: { id: number }) => record.id),
    [10],
  );
  const forbidden = await request(app)
    .post('/api/v1/clients')
    .set(client)
    .send({ fullName: 'Nueva', phone: '5566666666' });
  assert.equal(forbidden.status, 403);
});
