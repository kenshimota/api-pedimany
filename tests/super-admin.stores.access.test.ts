import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';
import { createClientTestEnv } from './helpers/clientTestApp';
import { createSuperAdminTestApp } from './helpers/superAdminTestApp';
import { authHeader, createAuthWorld, hashTestPassword } from './helpers/authWorld';
import { InMemoryStoreVerificationRepository } from './helpers/fakeStoreVerificationRepository';

test('super-admin store routes fail closed without authentication', async () => {
  const world = await createAuthWorld();
  const verificationRepository = new InMemoryStoreVerificationRepository(world.storeRepository);
  const app = createApp({
    env: createClientTestEnv(),
    checkDatabase: async () => undefined,
    superAdminStores: {
      repository: world.storeRepository,
      verificationRepository,
    },
  });

  for (const path of ['/api/v1/super-admin/stores', '/api/v1/super-admin/stores/1']) {
    const response = await request(app).get(path);
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, 'UNAUTHORIZED');
    assert.equal(response.headers['cache-control'], 'no-store');
  }

  const patch = await request(app)
    .patch('/api/v1/super-admin/stores/1/verification')
    .send({ verification_status: 'verified' });
  assert.equal(patch.status, 401);
  assert.equal(verificationRepository.events.length, 0);
});

test('super-admin routes require super_admin and deny inactive super_admin sessions', async () => {
  const world = await createAuthWorld();
  const verificationRepository = new InMemoryStoreVerificationRepository(world.storeRepository);
  const app = createSuperAdminTestApp(world, { verificationRepository });
  const superAdmin = await authHeader(app, 'super@example.com', 'Admin1234');

  assert.equal((await request(app).get('/api/v1/super-admin/stores')).status, 401);
  assert.equal((await request(app).get('/api/v1/super-admin/stores').set(superAdmin)).status, 200);

  const nonSuperAdmins = [
    await authHeader(app, 'admin@example.com', 'Admin1234'),
    await authHeader(app, 'mani@example.com', 'Mani1234'),
    await authHeader(app, 'clienta@example.com', 'Client1234'),
  ];

  for (const headers of nonSuperAdmins) {
    const list = await request(app).get('/api/v1/super-admin/stores').set(headers);
    assert.equal(list.status, 403);
    assert.equal(list.body.error.code, 'FORBIDDEN');
    assert.equal(list.body.error.stack, undefined);

    const detail = await request(app).get('/api/v1/super-admin/stores/1').set(headers);
    assert.equal(detail.status, 403);

    const patch = await request(app)
      .patch('/api/v1/super-admin/stores/1/verification')
      .set(headers)
      .send({ verification_status: 'verified' });
    assert.equal(patch.status, 403);
  }

  const inactiveHash = await hashTestPassword('Admin1234');
  world.userRepository.seedUser({
    id: 97,
    storeId: null,
    fullName: 'Super Inactivo',
    email: 'inactive-super@example.com',
    passwordHash: inactiveHash,
    roles: ['super_admin'],
  });
  const inactiveHeader = await authHeader(app, 'inactive-super@example.com', 'Admin1234');
  const inactiveRecord = world.userRepository.records.get(97);
  assert.ok(inactiveRecord);
  inactiveRecord.active = false;

  const denied = await request(app).get('/api/v1/super-admin/stores').set(inactiveHeader);
  assert.equal(denied.status, 401);
  assert.equal(denied.body.error.code, 'UNAUTHORIZED');
  assert.equal(verificationRepository.events.length, 0);
  assert.equal(world.storeRepository.records.get(1)?.verificationStatus, 'unverified');
});

test('admin store CRUD rejects verification fields through camelCase and snake_case aliases', async () => {
  const world = await createAuthWorld();
  const app = createSuperAdminTestApp(world);
  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');

  const attempts: Array<Record<string, unknown>> = [
    { verificationStatus: 'verified' },
    { verification_status: 'verified' },
    { verificationStatusId: 2 },
    { verification_status_id: 2 },
    { verifiedAt: '2026-06-01T12:00:00.000Z' },
    { verified_at: '2026-06-01T12:00:00.000Z' },
    { verifiedByUserId: 99 },
    { verified_by_user_id: 99 },
    { verificationNotes: 'intento' },
    { verification_notes: 'intento' },
  ];

  for (const field of attempts) {
    const create = await request(app)
      .post('/api/v1/stores')
      .set(admin)
      .send({ name: 'Tienda Intento', ...field });
    assert.equal(create.status, 403);
    assert.equal(create.body.error.code, 'FORBIDDEN');

    const update = await request(app)
      .patch('/api/v1/stores/1')
      .set(admin)
      .send({ name: 'Cambio', ...field });
    assert.equal(update.status, 403);
    assert.equal(update.body.error.code, 'FORBIDDEN');
  }

  const unknown = await request(app).patch('/api/v1/stores/1').set(admin).send({ extra: true });
  assert.equal(unknown.status, 400);

  const store = world.storeRepository.records.get(1);
  assert.equal(store?.name, 'Centro');
  assert.equal(store?.verificationStatus, 'unverified');
  assert.equal(store?.verifiedAt, null);
  assert.equal(store?.verifiedByUserId, null);
  assert.equal(store?.verificationNotes, null);

  const created = await request(app)
    .post('/api/v1/stores')
    .set(admin)
    .send({ name: 'Tienda Nueva' });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.verificationStatus, 'unverified');
  assert.equal(created.body.data.verifiedAt, null);
  assert.equal(created.body.data.verifiedByUserId, null);
  assert.equal(created.body.data.verificationNotes, null);

  const updated = await request(app).patch('/api/v1/stores/1').set(admin).send({ active: false });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.verificationStatus, 'unverified');
});

test('public store listing and detail expose only verificationStatus and keep unverified stores', async () => {
  const world = await createAuthWorld();
  const verificationRepository = new InMemoryStoreVerificationRepository(world.storeRepository);
  const app = createSuperAdminTestApp(world, { verificationRepository });
  const superAdmin = await authHeader(app, 'super@example.com', 'Admin1234');
  const client = await authHeader(app, 'clienta@example.com', 'Client1234');
  const admin = await authHeader(app, 'admin@example.com', 'Admin1234');

  const verified = await request(app)
    .patch('/api/v1/super-admin/stores/1/verification')
    .set(superAdmin)
    .send({ verification_status: 'verified', notes: 'Nota interna' });
  assert.equal(verified.status, 200);

  const list = await request(app).get('/api/v1/stores').set(client);
  assert.equal(list.status, 200);
  assert.equal(list.body.pagination.total, 2);
  const byId = new Map<number, Record<string, unknown>>(
    list.body.data.map((item: Record<string, unknown>) => [item.id as number, item]),
  );
  assert.equal(byId.get(1)?.verificationStatus, 'verified');
  assert.equal(byId.get(2)?.verificationStatus, 'unverified');
  for (const item of list.body.data as Array<Record<string, unknown>>) {
    assert.deepEqual(Object.keys(item).sort(), [
      'address',
      'id',
      'name',
      'phone',
      'verificationStatus',
    ]);
    assert.equal('verifiedAt' in item, false);
    assert.equal('verifiedByUserId' in item, false);
    assert.equal('verificationNotes' in item, false);
    assert.equal('active' in item, false);
  }

  const unverifiedDetail = await request(app).get('/api/v1/stores/2').set(client);
  assert.equal(unverifiedDetail.status, 200);
  assert.equal(unverifiedDetail.body.data.verificationStatus, 'unverified');
  assert.equal(JSON.stringify(unverifiedDetail.body).includes('Nota interna'), false);

  const verifiedDetail = await request(app).get('/api/v1/stores/1').set(client);
  assert.equal(verifiedDetail.status, 200);
  assert.equal(verifiedDetail.body.data.verificationStatus, 'verified');
  assert.equal('verifiedByUserId' in verifiedDetail.body.data, false);
  assert.equal('verificationNotes' in verifiedDetail.body.data, false);

  const adminDetail = await request(app).get('/api/v1/stores/1').set(admin);
  assert.equal(adminDetail.status, 200);
  assert.equal(adminDetail.body.data.verificationStatus, 'verified');
  assert.equal(adminDetail.body.data.verifiedByUserId, 99);
  assert.equal(adminDetail.body.data.verificationNotes, 'Nota interna');
});
