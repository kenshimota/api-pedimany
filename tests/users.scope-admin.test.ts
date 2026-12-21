import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { authHeader, createAuthTestApp, createAuthWorld } from './helpers/authWorld';

/**
 * Creates a store-scoped admin through the global admin API.
 *
 * @param app - Express app under test.
 * @param admin - Global admin authorization header.
 * @param email - New admin email.
 * @returns Created user identifier.
 */
async function createScopedAdmin(
  app: ReturnType<typeof createAuthTestApp>,
  admin: { Authorization: string },
  email: string,
): Promise<number> {
  const response = await request(app)
    .post('/api/v1/users')
    .set(admin)
    .send({
      fullName: 'Admin Tienda',
      email,
      password: 'Admin1234',
      roles: ['admin'],
      storeId: 1,
    });
  assert.equal(response.status, 201);
  return response.body.data.id as number;
}

test('admins cannot change their own storeId or roles', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const globalAdmin = await authHeader(app, 'admin@example.com', 'Admin1234');
  const scopedId = await createScopedAdmin(app, globalAdmin, 'admin.tienda@example.com');
  const scopedAdmin = await authHeader(app, 'admin.tienda@example.com', 'Admin1234');

  assert.equal(
    (await request(app).patch(`/api/v1/users/${scopedId}`).set(scopedAdmin).send({ storeId: null }))
      .status,
    403,
  );
  assert.equal(
    (await request(app).patch(`/api/v1/users/${scopedId}`).set(scopedAdmin).send({ storeId: 2 }))
      .status,
    403,
  );
  assert.equal(
    (
      await request(app)
        .patch(`/api/v1/users/${scopedId}`)
        .set(scopedAdmin)
        .send({ roles: ['admin', 'manicurist'], storeId: 1 })
    ).status,
    403,
  );
  assert.equal(
    (await request(app).patch('/api/v1/users/1').set(globalAdmin).send({ storeId: 1 })).status,
    403,
  );
  assert.equal(world.userRepository.records.get(scopedId)?.storeId, 1);
  assert.deepEqual(world.userRepository.records.get(scopedId)?.roles, ['admin']);
});

test('store-scoped admins only see users and filters from their own store', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const globalAdmin = await authHeader(app, 'admin@example.com', 'Admin1234');
  const scopedId = await createScopedAdmin(app, globalAdmin, 'admin.tienda@example.com');
  const scopedAdmin = await authHeader(app, 'admin.tienda@example.com', 'Admin1234');

  assert.equal((await request(app).get('/api/v1/users/20').set(scopedAdmin)).status, 404);
  assert.equal((await request(app).get('/api/v1/users/1').set(scopedAdmin)).status, 404);
  assert.equal((await request(app).get('/api/v1/users/30').set(scopedAdmin)).status, 404);
  assert.equal((await request(app).get('/api/v1/users/10').set(scopedAdmin)).status, 200);
  assert.equal(
    (await request(app).get('/api/v1/users').query({ storeId: 2 }).set(scopedAdmin)).status,
    403,
  );

  const list = await request(app).get('/api/v1/users').set(scopedAdmin);
  assert.equal(list.status, 200);
  assert.ok(list.body.data.every((user: { storeId: number | null }) => user.storeId === 1));
  const ids = list.body.data.map((user: { id: number }) => user.id);
  assert.ok(ids.includes(scopedId));
  assert.ok(ids.includes(10));
  assert.equal(ids.includes(20), false);
  assert.equal(ids.includes(1), false);
});

test('store-scoped admins cannot modify other admins or assign admin roles', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const globalAdmin = await authHeader(app, 'admin@example.com', 'Admin1234');
  const scopedId = await createScopedAdmin(app, globalAdmin, 'admin.tienda@example.com');
  const peerId = await createScopedAdmin(app, globalAdmin, 'admin.tienda2@example.com');
  const scopedAdmin = await authHeader(app, 'admin.tienda@example.com', 'Admin1234');

  assert.equal(scopedId > 0 && peerId > 0, true);
  assert.equal(
    (await request(app).patch('/api/v1/users/1').set(scopedAdmin).send({ password: 'Hacked1234' }))
      .status,
    404,
  );
  assert.equal(
    (
      await request(app)
        .patch('/api/v1/users/1')
        .set(scopedAdmin)
        .send({ roles: ['manicurist'], storeId: 1 })
    ).status,
    404,
  );
  assert.equal(
    (
      await request(app)
        .patch(`/api/v1/users/${peerId}`)
        .set(scopedAdmin)
        .send({ password: 'Hacked1234' })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(app)
        .patch(`/api/v1/users/${peerId}`)
        .set(scopedAdmin)
        .send({ email: 'hacked@example.com' })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(app)
        .patch(`/api/v1/users/${peerId}`)
        .set(scopedAdmin)
        .send({ roles: ['manicurist'] })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(app)
        .patch('/api/v1/users/10')
        .set(scopedAdmin)
        .send({ roles: ['admin', 'manicurist'], storeId: 1 })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(app)
        .patch('/api/v1/users/10')
        .set(scopedAdmin)
        .send({ roles: ['manicurist'], storeId: 2 })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(app)
        .patch('/api/v1/users/10')
        .set(scopedAdmin)
        .send({ roles: ['client'], storeId: null })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(app)
        .patch('/api/v1/users/10')
        .set(scopedAdmin)
        .send({ clientIds: [10] })
    ).status,
    403,
  );

  const allowed = await request(app)
    .patch('/api/v1/users/10')
    .set(scopedAdmin)
    .send({ fullName: 'Mani Scope Ok' });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.body.data.fullName, 'Mani Scope Ok');
});

test('store-scoped admins can only create manicurists in their own store', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const globalAdmin = await authHeader(app, 'admin@example.com', 'Admin1234');
  await createScopedAdmin(app, globalAdmin, 'admin.tienda@example.com');
  const scopedAdmin = await authHeader(app, 'admin.tienda@example.com', 'Admin1234');
  const base = {
    fullName: 'Nuevo Usuario',
    password: 'Client1234',
  };

  const forbiddenPayloads = [
    { ...base, email: 'c1@example.com', roles: ['admin'] },
    { ...base, email: 'c2@example.com', roles: ['admin'], storeId: 1 },
    { ...base, email: 'c3@example.com', roles: ['admin', 'manicurist'], storeId: 1 },
    { ...base, email: 'c4@example.com', roles: ['manicurist'], storeId: 2 },
    { ...base, email: 'c5@example.com', roles: ['manicurist'] },
    { ...base, email: 'c6@example.com', roles: ['client'] },
    { ...base, email: 'c7@example.com', roles: ['client'], storeId: 1 },
  ];

  for (const payload of forbiddenPayloads) {
    const response = await request(app).post('/api/v1/users').set(scopedAdmin).send(payload);
    assert.equal(response.status, 403);
  }

  const created = await request(app)
    .post('/api/v1/users')
    .set(scopedAdmin)
    .send({ ...base, email: 'c8@example.com', roles: ['manicurist'], storeId: 1 });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.storeId, 1);
});
