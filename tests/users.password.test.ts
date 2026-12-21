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

test('admin password reset revokes target sessions', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');
  const mani = await authHeader(app, 'mani@example.com', 'Mani1234');

  const reset = await request(app)
    .patch('/api/v1/users/10')
    .set(admin)
    .send({ password: 'Nuevo1234' });
  assert.equal(reset.status, 200);

  assert.equal((await request(app).get('/api/v1/auth/me').set(mani)).status, 401);
  assert.equal(
    (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'mani@example.com', password: 'Mani1234' })
    ).status,
    401,
  );
  assert.equal(
    (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'mani@example.com', password: 'Nuevo1234' })
    ).status,
    200,
  );
});
