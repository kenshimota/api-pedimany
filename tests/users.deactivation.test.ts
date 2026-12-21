import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { assertCanDeactivateUser } from '../src/users/user.policy';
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

test('admin deactivates a manicurist logically, revokes sessions and blocks login', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');
  const mani = await authHeader(app, 'mani@example.com', 'Mani1234');

  const response = await request(app).delete('/api/v1/users/10').set(admin);
  assert.equal(response.status, 200);
  assert.equal(response.body.data.active, false);
  assert.equal(world.userRepository.records.has(10), true);
  assert.equal(world.userRepository.records.get(10)?.active, false);

  assert.equal((await request(app).get('/api/v1/auth/me').set(mani)).status, 401);
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'mani@example.com', password: 'Mani1234' });
  assert.equal(login.status, 401);
});

test('admins cannot deactivate themselves or blocked users with active appointments', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');

  const self = await request(app).delete('/api/v1/users/1').set(admin);
  assert.equal(self.status, 403);

  world.upcomingAppointmentChecker.block(10);
  const blocked = await request(app).delete('/api/v1/users/10').set(admin);
  assert.equal(blocked.status, 409);
  assert.equal(blocked.body.error.code, 'USER_HAS_ACTIVE_APPOINTMENTS');
  assert.equal(world.userRepository.records.get(10)?.active, true);

  const missing = await request(app).delete('/api/v1/users/999').set(admin);
  assert.equal(missing.status, 404);
});

test('global admin can deactivate another admin unless it is the last active admin', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');

  const response = await request(app).delete('/api/v1/users/2').set(admin);
  assert.equal(response.status, 200);
  assert.equal(response.body.data.active, false);

  const target = world.userRepository.records.get(1);
  assert.ok(target);
  assert.throws(
    () =>
      assertCanDeactivateUser(
        { id: 999, roles: ['admin'], storeId: null, clientIds: [] },
        target,
        1,
      ),
    (error: { status?: number; code?: string }) =>
      error.status === 409 && error.code === 'LAST_ADMIN',
  );
});

test('store-scoped admin only deactivates manicurists of the same store', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const globalAdmin = await authHeader(app, 'admin@example.com', 'Admin1234');

  const created = await request(app)
    .post('/api/v1/users')
    .set(globalAdmin)
    .send({
      fullName: 'Admin Tienda',
      email: 'admin.tienda@example.com',
      password: 'Admin1234',
      roles: ['admin'],
      storeId: 1,
    });
  assert.equal(created.status, 201);
  const scopedAdminId = created.body.data.id as number;

  const createdAdminPeer = await request(app)
    .post('/api/v1/users')
    .set(globalAdmin)
    .send({
      fullName: 'Admin Tienda Dos',
      email: 'admin.tienda2@example.com',
      password: 'Admin1234',
      roles: ['admin'],
      storeId: 1,
    });
  assert.equal(createdAdminPeer.status, 201);
  const scopedAdmin = await authHeader(app, 'admin.tienda@example.com', 'Admin1234');

  const otherStore = await request(app).delete('/api/v1/users/20').set(scopedAdmin);
  assert.equal(otherStore.status, 404);

  const peerAdmin = await request(app)
    .delete(`/api/v1/users/${createdAdminPeer.body.data.id}`)
    .set(scopedAdmin);
  assert.equal(peerAdmin.status, 403);

  const clientTarget = await request(app).delete('/api/v1/users/30').set(scopedAdmin);
  assert.ok([403, 404].includes(clientTarget.status));

  const sameStore = await request(app).delete('/api/v1/users/10').set(scopedAdmin);
  assert.equal(sameStore.status, 200);
  assert.equal(sameStore.body.data.active, false);

  const superTarget = await request(app).delete('/api/v1/users/99').set(scopedAdmin);
  assert.equal(superTarget.status, 404);
  assert.equal(world.userRepository.records.has(scopedAdminId), true);
});
