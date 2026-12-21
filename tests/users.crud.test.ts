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

test('admin user CRUD supports multiple roles, store assignment and client links', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');

  const created = await request(app)
    .post('/api/v1/users')
    .set(admin)
    .send({
      fullName: 'Dueña Salón',
      email: 'duena@example.com',
      password: 'Duena1234',
      roles: ['admin', 'manicurist'],
      storeId: 1,
    });
  assert.equal(created.status, 201);
  assert.equal(created.headers['cache-control'], 'no-store');
  assert.deepEqual(created.body.data.roles, ['admin', 'manicurist']);
  assert.equal(created.body.data.storeId, 1);
  assert.equal(JSON.stringify(created.body).includes('passwordHash'), false);

  const ownerLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'duena@example.com', password: 'Duena1234' });
  assert.equal(ownerLogin.status, 200);
  assert.deepEqual(ownerLogin.body.data.user.roles, ['admin', 'manicurist']);
  assert.equal(ownerLogin.body.data.user.storeId, 1);

  const clientUser = await request(app)
    .post('/api/v1/users')
    .set(admin)
    .send({
      fullName: 'Clienta Dos Tiendas',
      email: 'dos@example.com',
      password: 'Client1234',
      roles: ['client'],
      clientIds: [10, 20],
    });
  assert.equal(clientUser.status, 201);
  assert.equal(clientUser.body.data.storeId, null);
  assert.deepEqual(
    clientUser.body.data.userClients.map((link: { clientId: number }) => link.clientId).sort(),
    [10, 20],
  );

  const duplicate = await request(app)
    .post('/api/v1/users')
    .set(admin)
    .send({
      fullName: 'Repetida',
      email: 'duena@example.com',
      password: 'Client1234',
      roles: ['client'],
    });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error.code, 'EMAIL_ALREADY_REGISTERED');

  const detail = await request(app).get('/api/v1/users/10').set(admin);
  assert.equal(detail.status, 200);
  assert.deepEqual(detail.body.data.roles, ['manicurist']);
  assert.equal(detail.body.data.storeId, 1);
  assert.deepEqual(detail.body.data.userClients, []);

  const hiddenSuper = await request(app).get('/api/v1/users/99').set(admin);
  assert.equal(hiddenSuper.status, 404);

  const list = await request(app).get('/api/v1/users').set(admin);
  assert.equal(list.status, 200);
  assert.equal(JSON.stringify(list.body).includes('super@example.com'), false);
  assert.equal(JSON.stringify(list.body).includes('passwordHash'), false);

  const byRole = await request(app).get('/api/v1/users').query({ role: 'manicurist' }).set(admin);
  assert.equal(byRole.body.pagination.total, 3);

  const byStore = await request(app).get('/api/v1/users').query({ storeId: 2 }).set(admin);
  assert.equal(byStore.body.pagination.total, 1);

  const search = await request(app).get('/api/v1/users').query({ search: 'duena' }).set(admin);
  assert.equal(search.body.pagination.total, 1);

  const updated = await request(app)
    .patch('/api/v1/users/10')
    .set(admin)
    .send({ fullName: 'Mani Actualizada', roles: ['admin', 'manicurist'], storeId: 1 });
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.body.data.roles, ['admin', 'manicurist']);
  assert.equal(updated.body.data.fullName, 'Mani Actualizada');

  const selfRoles = await request(app)
    .patch('/api/v1/users/1')
    .set(admin)
    .send({ roles: ['admin', 'manicurist'], storeId: 1 });
  assert.equal(selfRoles.status, 403);
});

test('user creation and update enforce roles, store scope and safe references', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');

  const invalidPayloads: Array<{ payload: Record<string, unknown>; status: number }> = [
    {
      payload: {
        fullName: 'Sin Rol',
        email: 'x1@example.com',
        password: 'Client1234',
        roles: [],
      },
      status: 400,
    },
    {
      payload: {
        fullName: 'Duplicado',
        email: 'x2@example.com',
        password: 'Client1234',
        roles: ['admin', 'admin'],
      },
      status: 400,
    },
    {
      payload: {
        fullName: 'Escalada',
        email: 'x3@example.com',
        password: 'Client1234',
        roles: ['super_admin'],
      },
      status: 403,
    },
    {
      payload: {
        fullName: 'Desconocido',
        email: 'x4@example.com',
        password: 'Client1234',
        roles: ['owner'],
      },
      status: 400,
    },
    {
      payload: {
        fullName: 'Sin Tienda',
        email: 'x5@example.com',
        password: 'Client1234',
        roles: ['manicurist'],
      },
      status: 400,
    },
    {
      payload: {
        fullName: 'Clienta Con Tienda',
        email: 'x6@example.com',
        password: 'Client1234',
        roles: ['client'],
        storeId: 1,
      },
      status: 400,
    },
    {
      payload: {
        fullName: 'Roles Incompatibles',
        email: 'x7@example.com',
        password: 'Client1234',
        roles: ['client', 'manicurist'],
        storeId: 1,
      },
      status: 400,
    },
    {
      payload: {
        fullName: 'Tienda Inexistente',
        email: 'x8@example.com',
        password: 'Client1234',
        roles: ['manicurist'],
        storeId: 999,
      },
      status: 400,
    },
    {
      payload: {
        fullName: 'Clienta Inválida',
        email: 'x9@example.com',
        password: 'Client1234',
        roles: ['client'],
        clientIds: [999],
      },
      status: 400,
    },
    {
      payload: {
        fullName: 'Misma Tienda',
        email: 'x10@example.com',
        password: 'Client1234',
        roles: ['client'],
        clientIds: [10, 30],
      },
      status: 400,
    },
    {
      payload: {
        fullName: 'Escalada',
        email: 'x11@example.com',
        password: 'Client1234',
        roles: ['admin'],
        storeId: 1,
        unknown: true,
      },
      status: 400,
    },
  ];

  for (const { payload, status } of invalidPayloads) {
    const response = await request(app).post('/api/v1/users').set(admin).send(payload);
    assert.equal(response.status, status);
  }

  const selfEscalation = await request(app)
    .patch('/api/v1/users/1')
    .set(admin)
    .send({ roles: ['super_admin'] });
  assert.equal(selfEscalation.status, 403);

  const unknownRolePatch = await request(app)
    .patch('/api/v1/users/10')
    .set(admin)
    .send({ roles: ['owner'] });
  assert.equal(unknownRolePatch.status, 400);

  const duplicateEmail = await request(app)
    .patch('/api/v1/users/10')
    .set(admin)
    .send({ email: 'admin@example.com' });
  assert.equal(duplicateEmail.status, 409);

  const cannotRemoveClientRole = await request(app)
    .patch('/api/v1/users/30')
    .set(admin)
    .send({ roles: ['client', 'manicurist'], storeId: 1 });
  assert.equal(cannotRemoveClientRole.status, 400);
});

test('non-admin users cannot access user administration', async () => {
  const world = await createAuthWorld();
  const app = createAuthTestApp(world);
  const manicurist = await authHeader(app, 'mani@example.com', 'Mani1234');
  const client = await authHeader(app, 'clienta@example.com', 'Client1234');

  for (const headers of [manicurist, client]) {
    assert.equal((await request(app).get('/api/v1/users').set(headers)).status, 403);
    assert.equal((await request(app).get('/api/v1/users/10').set(headers)).status, 403);
    assert.equal(
      (
        await request(app)
          .post('/api/v1/users')
          .set(headers)
          .send({
            fullName: 'Nuevo',
            email: 'nuevo@example.com',
            password: 'Client1234',
            roles: ['client'],
          })
      ).status,
      403,
    );
    assert.equal((await request(app).delete('/api/v1/users/10').set(headers)).status, 403);
  }

  assert.equal((await request(app).get('/api/v1/users')).status, 401);
});
