import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createSuperAdminTestApp } from './helpers/superAdminTestApp';
import { authHeader, createAuthWorld } from './helpers/authWorld';
import { InMemoryStoreVerificationRepository } from './helpers/fakeStoreVerificationRepository';

test('super-admin lists all stores with verification, active, search and pagination filters', async () => {
  const world = await createAuthWorld();
  world.storeRepository.seedStore({
    id: 3,
    name: 'Sucursal Sur',
    active: false,
    verificationStatus: 'verified',
    verifiedAt: new Date('2026-05-01T10:00:00.000Z'),
    verifiedByUserId: 99,
    verificationNotes: 'Verificada',
  });
  world.storeRepository.seedStore({ id: 4, name: 'Centro Dos' });
  const app = createSuperAdminTestApp(world);
  const superAdmin = await authHeader(app, 'super@example.com', 'Admin1234');

  const all = await request(app).get('/api/v1/super-admin/stores').set(superAdmin);
  assert.equal(all.status, 200);
  assert.equal(all.headers['cache-control'], 'no-store');
  assert.equal(all.body.pagination.total, 4);
  assert.ok(
    all.body.data.every(
      (item: Record<string, unknown>) =>
        typeof item.verificationStatus === 'string' &&
        Object.prototype.hasOwnProperty.call(item, 'verifiedAt') &&
        Object.prototype.hasOwnProperty.call(item, 'verifiedByUserId') &&
        Object.prototype.hasOwnProperty.call(item, 'verificationNotes'),
    ),
  );

  const verified = await request(app)
    .get('/api/v1/super-admin/stores')
    .query({ verification_status: 'verified' })
    .set(superAdmin);
  assert.equal(verified.status, 200);
  assert.equal(verified.body.pagination.total, 1);
  assert.equal(verified.body.data[0].id, 3);
  assert.equal(verified.body.data[0].verifiedByUserId, 99);

  const unverified = await request(app)
    .get('/api/v1/super-admin/stores')
    .query({ verificationStatus: 'unverified' })
    .set(superAdmin);
  assert.equal(unverified.body.pagination.total, 3);

  const inactive = await request(app)
    .get('/api/v1/super-admin/stores')
    .query({ active: 'false' })
    .set(superAdmin);
  assert.equal(inactive.body.pagination.total, 1);
  assert.equal(inactive.body.data[0].id, 3);

  const search = await request(app)
    .get('/api/v1/super-admin/stores')
    .query({ q: 'sucursal' })
    .set(superAdmin);
  assert.equal(search.body.pagination.total, 1);
  assert.equal(search.body.data[0].id, 3);

  const combined = await request(app)
    .get('/api/v1/super-admin/stores')
    .query({ verification_status: 'unverified', search: 'centro' })
    .set(superAdmin);
  assert.deepEqual(combined.body.data.map((item: { id: number }) => item.id).sort(), [1, 4]);

  const page = await request(app)
    .get('/api/v1/super-admin/stores')
    .query({ page: 2, page_size: 2 })
    .set(superAdmin);
  assert.equal(page.body.data.length, 2);
  assert.deepEqual(page.body.pagination, { page: 2, pageSize: 2, total: 4, totalPages: 2 });

  for (const query of [
    { verification_status: 'pending' },
    { active: 'maybe' },
    { unknown: 'x' },
    { page: '0' },
  ]) {
    const invalid = await request(app)
      .get('/api/v1/super-admin/stores')
      .query(query)
      .set(superAdmin);
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
  }

  assert.equal(
    (await request(app).get('/api/v1/super-admin/stores/abc').set(superAdmin)).status,
    400,
  );
  assert.equal(
    (await request(app).get('/api/v1/super-admin/stores/999').set(superAdmin)).status,
    404,
  );
});

test('super-admin PATCH verification records actor, timestamp, history and is idempotent', async () => {
  const world = await createAuthWorld();
  const verificationRepository = new InMemoryStoreVerificationRepository(world.storeRepository);
  const app = createSuperAdminTestApp(world, { verificationRepository });
  const superAdmin = await authHeader(app, 'super@example.com', 'Admin1234');
  const firstTime = new Date(world.clock.current.getTime());

  const verified = await request(app)
    .patch('/api/v1/super-admin/stores/1/verification')
    .set(superAdmin)
    .send({ verification_status: 'verified', notes: '  Confirmada en visita  ' });
  assert.equal(verified.status, 200);
  assert.equal(verified.headers['cache-control'], 'no-store');
  assert.equal(verified.body.data.id, 1);
  assert.equal(verified.body.data.name, 'Centro');
  assert.equal(verified.body.data.active, true);
  assert.equal(verified.body.data.verificationStatus, 'verified');
  assert.equal(verified.body.data.verifiedAt, firstTime.toISOString());
  assert.equal(verified.body.data.verifiedByUserId, 99);
  assert.equal(verified.body.data.verificationNotes, 'Confirmada en visita');

  assert.equal(verificationRepository.events.length, 1);
  assert.deepEqual(verificationRepository.events[0], {
    id: 1,
    storeId: 1,
    verificationStatus: 'verified',
    changedByUserId: 99,
    notes: 'Confirmada en visita',
    createdAt: firstTime,
  });

  const detail = await request(app).get('/api/v1/super-admin/stores/1').set(superAdmin);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.verifiedByUserId, 99);
  assert.equal(detail.body.data.verificationNotes, 'Confirmada en visita');
  assert.deepEqual(detail.body.data.verificationEvents, [
    {
      id: 1,
      storeId: 1,
      verificationStatus: 'verified',
      changedByUserId: 99,
      notes: 'Confirmada en visita',
      createdAt: firstTime.toISOString(),
    },
  ]);

  const secondTime = new Date(firstTime.getTime() + 30 * 60_000);
  world.clock.current = secondTime;
  const repeated = await request(app)
    .patch('/api/v1/super-admin/stores/1/verification')
    .set(superAdmin)
    .send({ verificationStatus: 'verified', notes: 'No debe cambiar' });
  assert.equal(repeated.status, 200);
  assert.equal(repeated.body.data.verifiedAt, firstTime.toISOString());
  assert.equal(repeated.body.data.verificationNotes, 'Confirmada en visita');
  assert.equal(verificationRepository.events.length, 1);

  const unverified = await request(app)
    .patch('/api/v1/super-admin/stores/1/verification')
    .set(superAdmin)
    .send({ verification_status: 'unverified', notes: 'Revisar existencia' });
  assert.equal(unverified.status, 200);
  assert.equal(unverified.body.data.verificationStatus, 'unverified');
  assert.equal(unverified.body.data.verifiedAt, null);
  assert.equal(unverified.body.data.verifiedByUserId, null);
  assert.equal(unverified.body.data.verificationNotes, 'Revisar existencia');
  assert.equal(verificationRepository.events.length, 2);
  assert.equal(verificationRepository.events[1]?.verificationStatus, 'unverified');
  assert.equal(verificationRepository.events[1]?.createdAt.getTime(), secondTime.getTime());
  assert.ok(world.storeRepository.records.get(1));

  const repeatedUnverified = await request(app)
    .patch('/api/v1/super-admin/stores/1/verification')
    .set(superAdmin)
    .send({ verificationStatus: 'unverified', notes: 'Otro texto' });
  assert.equal(repeatedUnverified.body.data.verificationNotes, 'Revisar existencia');
  assert.equal(verificationRepository.events.length, 2);

  const history = await request(app).get('/api/v1/super-admin/stores/1').set(superAdmin);
  assert.deepEqual(
    history.body.data.verificationEvents.map(
      (event: { verificationStatus: string }) => event.verificationStatus,
    ),
    ['verified', 'unverified'],
  );

  const noNotes = await request(app)
    .patch('/api/v1/super-admin/stores/2/verification')
    .set(superAdmin)
    .send({ verification_status: 'verified' });
  assert.equal(noNotes.status, 200);
  assert.equal(noNotes.body.data.verificationNotes, null);
});

test('super-admin verification PATCH validates body, id and missing stores', async () => {
  const world = await createAuthWorld();
  const verificationRepository = new InMemoryStoreVerificationRepository(world.storeRepository);
  const app = createSuperAdminTestApp(world, { verificationRepository });
  const superAdmin = await authHeader(app, 'super@example.com', 'Admin1234');

  for (const payload of [
    {},
    { notes: 'sin estado' },
    { verification_status: 'approved' },
    { verification_status: 'verified', extra: true },
    { verification_status: 'verified', verificationStatus: 'verified' },
    { verification_status: 'verified', notes: 5 },
    { verification_status: 'verified', notes: 'x'.repeat(2001) },
  ]) {
    const response = await request(app)
      .patch('/api/v1/super-admin/stores/1/verification')
      .set(superAdmin)
      .send(payload);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  }

  assert.equal(
    (
      await request(app)
        .patch('/api/v1/super-admin/stores/abc/verification')
        .set(superAdmin)
        .send({ verification_status: 'verified' })
    ).status,
    400,
  );
  assert.equal(
    (
      await request(app)
        .patch('/api/v1/super-admin/stores/999/verification')
        .set(superAdmin)
        .send({ verification_status: 'verified' })
    ).status,
    404,
  );
  assert.equal(verificationRepository.events.length, 0);
  assert.equal(world.storeRepository.records.get(1)?.verificationStatus, 'unverified');
});
