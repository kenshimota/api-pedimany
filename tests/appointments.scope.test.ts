import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor } from './helpers/clientTestApp';
import { createAppointmentWorld, type AppointmentWorld } from './helpers/appointmentWorld';

/**
 * Seeds appointments across two stores and linked client records.
 *
 * @param world - Appointment test world.
 */
function seedAppointments(world: AppointmentWorld): void {
  world.clientRepository.seedClient({
    id: 4,
    storeId: 2,
    fullName: 'Ana en tienda dos',
    phone: '5544444444',
  });
  world.appointmentRepository.seedAppointment({
    id: 1,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    startsAt: new Date('2026-12-21T15:00:00.000Z'),
    endsAt: new Date('2026-12-21T15:45:00.000Z'),
    status: 'requested',
  });
  world.appointmentRepository.seedAppointment({
    id: 2,
    storeId: 1,
    clientId: 3,
    serviceId: 1,
    manicuristId: 11,
    startsAt: new Date('2026-12-21T16:00:00.000Z'),
    endsAt: new Date('2026-12-21T16:45:00.000Z'),
    status: 'approved',
    approvedAt: new Date('2026-12-20T12:00:00.000Z'),
    approvedByUserId: 11,
  });
  world.appointmentRepository.seedAppointment({
    id: 3,
    storeId: 2,
    clientId: 2,
    serviceId: 2,
    manicuristId: 20,
    startsAt: new Date('2026-12-21T17:00:00.000Z'),
    endsAt: new Date('2026-12-21T18:00:00.000Z'),
    status: 'requested',
  });
  world.appointmentRepository.seedAppointment({
    id: 4,
    storeId: 2,
    clientId: 4,
    serviceId: 2,
    manicuristId: 20,
    startsAt: new Date('2026-12-21T18:00:00.000Z'),
    endsAt: new Date('2026-12-21T19:00:00.000Z'),
    status: 'requested',
  });
}

test('admins see all stores and can filter by store, client, manicurist, status, date and page', async () => {
  const world = createAppointmentWorld();
  seedAppointments(world);
  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const app = world.buildApp(admin);

  const all = await request(app).get('/api/v1/appointments');
  assert.equal(all.status, 200);
  assert.equal(all.headers['cache-control'], 'no-store');
  assert.equal(all.body.pagination.total, 4);
  assert.deepEqual(
    all.body.data.map((item: { id: number }) => item.id),
    [1, 2, 3, 4],
  );

  const byStore = await request(app).get('/api/v1/appointments').query({ store_id: '2' });
  assert.equal(byStore.body.pagination.total, 2);
  assert.ok(byStore.body.data.every((item: { storeId: number }) => item.storeId === 2));

  const byClient = await request(app).get('/api/v1/appointments').query({ clientId: '1' });
  assert.equal(byClient.body.pagination.total, 1);
  assert.equal(byClient.body.data[0].id, 1);

  const byManicurist = await request(app).get('/api/v1/appointments').query({ manicuristId: '11' });
  assert.equal(byManicurist.body.pagination.total, 1);
  assert.equal(byManicurist.body.data[0].id, 2);

  const byStatusName = await request(app).get('/api/v1/appointments').query({ status: 'approved' });
  assert.equal(byStatusName.body.pagination.total, 1);
  assert.equal(byStatusName.body.data[0].id, 2);

  const byStatusId = await request(app).get('/api/v1/appointments').query({ status_id: '1' });
  assert.equal(byStatusId.body.pagination.total, 3);

  const byDate = await request(app).get('/api/v1/appointments').query({ date: '2026-12-21' });
  assert.equal(byDate.body.pagination.total, 4);

  const otherDate = await request(app).get('/api/v1/appointments').query({ date: '2026-12-22' });
  assert.equal(otherDate.body.pagination.total, 0);

  const range = await request(app)
    .get('/api/v1/appointments')
    .query({ from: '2026-12-21T16:00:00Z', to: '2026-12-21T17:00:00Z' });
  assert.deepEqual(
    range.body.data.map((item: { id: number }) => item.id),
    [2, 3],
  );

  const page = await request(app).get('/api/v1/appointments').query({ page: '2', page_size: '2' });
  assert.ok(page.body.data.every((item: { id: number }) => item.id === 3 || item.id === 4));
  assert.equal(page.body.data[0].id, 3);
  assert.deepEqual(page.body.pagination, { page: 2, pageSize: 2, total: 4, totalPages: 2 });
});

test('manicurists are restricted to their store and receive 404 outside scope', async () => {
  const world = createAppointmentWorld();
  seedAppointments(world);
  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const app = world.buildApp(manicurist);

  const list = await request(app).get('/api/v1/appointments');
  assert.equal(list.status, 200);
  assert.deepEqual(
    list.body.data.map((item: { id: number }) => item.id),
    [1, 2],
  );

  assert.equal(
    (await request(app).get('/api/v1/appointments').query({ storeId: '2' })).status,
    403,
  );
  assert.equal((await request(app).get('/api/v1/appointments/1')).status, 200);
  assert.equal((await request(app).get('/api/v1/appointments/3')).status, 404);
  assert.equal((await request(app).get('/api/v1/appointments/999')).status, 404);
});

test('clients see only their linked client records across stores and cannot bypass scope', async () => {
  const world = createAppointmentWorld();
  seedAppointments(world);
  const client = buildActor({
    id: 30,
    roles: ['client'],
    storeId: null,
    clientIds: [1, 4],
  });
  const app = world.buildApp(client);

  const list = await request(app).get('/api/v1/appointments');
  assert.equal(list.status, 200);
  assert.deepEqual(
    list.body.data.map((item: { id: number }) => item.id),
    [1, 4],
  );

  const storeFiltered = await request(app).get('/api/v1/appointments').query({ storeId: '2' });
  assert.equal(storeFiltered.body.pagination.total, 1);
  assert.equal(storeFiltered.body.data[0].id, 4);

  const forbiddenClientFilter = await request(app)
    .get('/api/v1/appointments')
    .query({ clientId: '3' });
  assert.equal(forbiddenClientFilter.status, 403);

  assert.equal((await request(app).get('/api/v1/appointments/1')).status, 200);
  assert.equal((await request(app).get('/api/v1/appointments/4')).status, 200);
  assert.equal((await request(app).get('/api/v1/appointments/2')).status, 404);
  assert.equal((await request(app).get('/api/v1/appointments/3')).status, 404);
  assert.equal(
    (await request(app).patch('/api/v1/appointments/1').send({ notes: 'x' })).status,
    403,
  );
});

test('clients without linked records see an empty list and invalid filters fail validation', async () => {
  const world = createAppointmentWorld();
  seedAppointments(world);
  const unlinkedClient = buildActor({
    id: 31,
    roles: ['client'],
    storeId: null,
    clientIds: [],
  });
  const emptyApp = world.buildApp(unlinkedClient);
  const empty = await request(emptyApp).get('/api/v1/appointments');
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.data, []);
  assert.equal(empty.body.pagination.total, 0);

  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const adminApp = world.buildApp(admin);
  const unknownStatus = await request(adminApp)
    .get('/api/v1/appointments')
    .query({ status: 'missing' });
  assert.equal(unknownStatus.status, 400);
  assert.equal(unknownStatus.body.error.code, 'INVALID_STATUS');

  const unknownStatusId = await request(adminApp)
    .get('/api/v1/appointments')
    .query({ statusId: '999' });
  assert.equal(unknownStatusId.status, 400);

  assert.equal(
    (await request(adminApp).get('/api/v1/appointments').query({ unexpected: '1' })).status,
    400,
  );
  assert.equal((await request(adminApp).get('/api/v1/appointments/abc')).status, 400);
  assert.equal(
    (
      await request(adminApp)
        .get('/api/v1/appointments')
        .query({ date: '2026-12-21', from: '2026-12-21' })
    ).status,
    400,
  );
});
