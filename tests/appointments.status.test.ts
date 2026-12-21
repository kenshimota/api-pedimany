import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor } from './helpers/clientTestApp';
import { FIXED_NOW, createAppointmentWorld } from './helpers/appointmentWorld';

/**
 * Seeds a requested appointment for store 1 and manicurist 10.
 *
 * @param world - Appointment test world.
 * @param id - Optional appointment identifier.
 * @returns Seeded appointment record.
 */
function seedRequested(
  world: ReturnType<typeof createAppointmentWorld>,
  id = 1,
): ReturnType<typeof world.appointmentRepository.seedAppointment> {
  return world.appointmentRepository.seedAppointment({
    id,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    requestedByUserId: 30,
    status: 'requested',
    startsAt: new Date(`2026-12-2${id}T15:00:00.000Z`),
    endsAt: new Date(`2026-12-2${id}T15:45:00.000Z`),
  });
}

test('appointment status catalog is readable by authenticated actors and aliased', async () => {
  const world = createAppointmentWorld();
  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const app = world.buildApp(client);

  const catalog = await request(app).get('/api/v1/appointment-statuses');
  assert.equal(catalog.status, 200);
  assert.equal(catalog.headers['cache-control'], 'no-store');
  assert.deepEqual(
    catalog.body.data.map((item: { name: string }) => item.name),
    ['requested', 'approved', 'completed', 'cancelled', 'no_show'],
  );

  const alias = await request(app).get('/api/v1/appointments/statuses');
  assert.equal(alias.status, 200);
  assert.equal(alias.body.data.length, 5);

  const unknownRole = buildActor({ id: 99, roles: [], storeId: null });
  assert.equal(
    (await request(world.buildApp(unknownRole)).get('/api/v1/appointment-statuses')).status,
    403,
  );
});

test('only the assigned store manicurist can approve a requested appointment', async () => {
  const world = createAppointmentWorld();
  seedRequested(world);
  const assigned = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const approved = await request(world.buildApp(assigned)).post('/api/v1/appointments/1/approve');

  assert.equal(approved.status, 200);
  assert.equal(approved.body.data.status, 'approved');
  assert.equal(approved.body.data.statusId, 2);
  assert.equal(approved.body.data.approvedAt, FIXED_NOW.toISOString());
  assert.equal(approved.body.data.approvedByUserId, 10);

  const again = await request(world.buildApp(assigned)).post('/api/v1/appointments/1/approve');
  assert.equal(again.status, 409);
  assert.equal(again.body.error.code, 'INVALID_STATUS_TRANSITION');
});

test('approval rejects other manicurists, admins, clients and unauthenticated roles', async () => {
  const world = createAppointmentWorld();
  seedRequested(world);
  const actors = [
    buildActor({ id: 11, roles: ['manicurist'], storeId: 1 }),
    buildActor({ id: 50, roles: ['admin'], storeId: null }),
    buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] }),
    buildActor({ id: 20, roles: ['manicurist'], storeId: 2 }),
    buildActor({ id: 70, roles: [], storeId: null }),
  ];

  for (const actor of actors) {
    const response = await request(world.buildApp(actor)).post('/api/v1/appointments/1/approve');
    assert.equal(response.status, 403);
    assert.equal(response.body.error.code, 'FORBIDDEN');
  }

  const missing = await request(world.buildApp(actors[0])).post('/api/v1/appointments/999/approve');
  assert.equal(missing.status, 404);
});

test('reject cancels requested appointments for assigned and store staff only', async () => {
  const world = createAppointmentWorld();
  seedRequested(world, 1);
  seedRequested(world, 2);
  seedRequested(world, 3);

  const assigned = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const first = await request(world.buildApp(assigned)).post('/api/v1/appointments/1/reject');
  assert.equal(first.status, 200);
  assert.equal(first.body.data.status, 'cancelled');
  assert.equal(first.body.data.statusId, 4);

  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const second = await request(world.buildApp(admin)).post('/api/v1/appointments/2/reject');
  assert.equal(second.status, 200);
  assert.equal(second.body.data.status, 'cancelled');

  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  assert.equal(
    (await request(world.buildApp(client)).post('/api/v1/appointments/3/reject')).status,
    403,
  );

  const approved = world.appointmentRepository.seedAppointment({
    id: 4,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    status: 'approved',
    startsAt: new Date('2026-12-24T15:00:00.000Z'),
    endsAt: new Date('2026-12-24T15:45:00.000Z'),
  });
  assert.ok(approved);
  const invalid = await request(world.buildApp(assigned)).post('/api/v1/appointments/4/reject');
  assert.equal(invalid.status, 409);
  assert.equal(invalid.body.error.code, 'INVALID_STATUS_TRANSITION');
});

test('reject requires the assigned manicurist to belong to the appointment store', async () => {
  const world = createAppointmentWorld();
  seedRequested(world, 1);
  const wrongStore = buildActor({ id: 10, roles: ['manicurist'], storeId: 2 });
  const noStore = buildActor({ id: 10, roles: ['manicurist'], storeId: null });

  assert.equal(
    (await request(world.buildApp(wrongStore)).post('/api/v1/appointments/1/reject')).status,
    403,
  );
  assert.equal(
    (await request(world.buildApp(noStore)).post('/api/v1/appointments/1/reject')).status,
    403,
  );
  assert.equal(world.appointmentRepository.records.get(1)?.status, 'requested');
});

test('generic status changes follow the documented transition machine', async () => {
  const world = createAppointmentWorld();
  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const app = world.buildApp(admin);
  seedRequested(world, 1);
  world.appointmentRepository.seedAppointment({
    id: 2,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    status: 'approved',
    startsAt: new Date('2026-12-23T15:00:00.000Z'),
    endsAt: new Date('2026-12-23T15:45:00.000Z'),
  });
  world.appointmentRepository.seedAppointment({
    id: 3,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    status: 'approved',
    startsAt: new Date('2026-12-24T15:00:00.000Z'),
    endsAt: new Date('2026-12-24T15:45:00.000Z'),
  });

  const completed = await request(app)
    .patch('/api/v1/appointments/2/status')
    .send({ status: 'completed' });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.data.status, 'completed');

  const noShow = await request(app).patch('/api/v1/appointments/3/status').send({ status_id: 5 });
  assert.equal(noShow.status, 200);
  assert.equal(noShow.body.data.status, 'no_show');

  const cancelled = await request(app)
    .patch('/api/v1/appointments/1/status')
    .send({ status: 'cancelled' });
  assert.equal(cancelled.status, 200);

  const terminal = await request(app)
    .patch('/api/v1/appointments/2/status')
    .send({ status: 'cancelled' });
  assert.equal(terminal.status, 409);

  const bypassApproval = await request(app)
    .patch('/api/v1/appointments/1/status')
    .send({ status: 'approved' });
  assert.equal(bypassApproval.status, 409);

  const unknown = await request(app)
    .patch('/api/v1/appointments/3/status')
    .send({ status: 'missing' });
  assert.equal(unknown.status, 400);
  assert.equal(unknown.body.error.code, 'INVALID_STATUS');

  const invalidBody = await request(app)
    .patch('/api/v1/appointments/3/status')
    .send({ status: 'cancelled', statusId: 4 });
  assert.equal(invalidBody.status, 400);
});

test('status changes reject clients and hide appointments from other stores', async () => {
  const world = createAppointmentWorld();
  seedRequested(world, 1);
  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const clientResponse = await request(world.buildApp(client))
    .patch('/api/v1/appointments/1/status')
    .send({ status: 'cancelled' });
  assert.equal(clientResponse.status, 403);

  const otherStore = buildActor({ id: 20, roles: ['manicurist'], storeId: 2 });
  const otherStoreResponse = await request(world.buildApp(otherStore))
    .patch('/api/v1/appointments/1/status')
    .send({ status: 'cancelled' });
  assert.equal(otherStoreResponse.status, 404);
});
