import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor } from './helpers/clientTestApp';
import { createAppointmentWorld } from './helpers/appointmentWorld';

/**
 * Seeds a requested appointment for store 1 and manicurist 10.
 *
 * @param world - Appointment test world.
 */
function seedBaseAppointments(world: ReturnType<typeof createAppointmentWorld>): void {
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
    manicuristId: 10,
    startsAt: new Date('2026-12-21T16:00:00.000Z'),
    endsAt: new Date('2026-12-21T16:45:00.000Z'),
    status: 'approved',
    approvedByUserId: 10,
  });
}

test('staff can reschedule, change service, manicurist and notes recalculating endsAt', async () => {
  const world = createAppointmentWorld();
  seedBaseAppointments(world);
  world.serviceRepository.seedService({
    id: 5,
    storeId: 1,
    categoryId: 1,
    name: 'Acrílica',
    priceCents: 25000,
    durationMinutes: 90,
  });
  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const app = world.buildApp(manicurist);

  const notesOnly = await request(app).patch('/api/v1/appointments/1').send({
    notes: '  clienta puntual  ',
  });
  assert.equal(notesOnly.status, 200);
  assert.equal(notesOnly.body.data.notes, 'clienta puntual');
  assert.equal(notesOnly.body.data.startsAt, '2026-12-21T15:00:00.000Z');
  assert.equal(notesOnly.body.data.endsAt, '2026-12-21T15:45:00.000Z');

  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const adminApp = world.buildApp(admin);
  const changedService = await request(adminApp)
    .patch('/api/v1/appointments/1')
    .send({ service_id: 5, manicuristId: 11 });
  assert.equal(changedService.status, 200);
  assert.equal(changedService.body.data.serviceId, 5);
  assert.equal(changedService.body.data.manicuristId, 11);
  assert.equal(changedService.body.data.endsAt, '2026-12-21T16:30:00.000Z');

  const rescheduled = await request(adminApp)
    .patch('/api/v1/appointments/1')
    .send({ startsAt: '2026-12-21T17:00:00Z', notes: null });
  assert.equal(rescheduled.status, 200);
  assert.equal(rescheduled.body.data.startsAt, '2026-12-21T17:00:00.000Z');
  assert.equal(rescheduled.body.data.endsAt, '2026-12-21T18:30:00.000Z');
  assert.equal(rescheduled.body.data.notes, null);
  assert.equal(rescheduled.body.data.status, 'requested');
});

test('non-assigned store manicurists cannot reassign, edit or approve another appointment', async () => {
  const world = createAppointmentWorld();
  seedBaseAppointments(world);
  const otherManicurist = buildActor({ id: 11, roles: ['manicurist'], storeId: 1 });
  const app = world.buildApp(otherManicurist);

  const reassign = await request(app).patch('/api/v1/appointments/1').send({ manicuristId: 11 });
  assert.equal(reassign.status, 403);
  assert.equal(reassign.body.error.code, 'FORBIDDEN');

  const editNotes = await request(app)
    .patch('/api/v1/appointments/1')
    .send({ notes: 'intento ajeno' });
  assert.equal(editNotes.status, 403);

  const approve = await request(app).post('/api/v1/appointments/1/approve');
  assert.equal(approve.status, 403);

  const stored = world.appointmentRepository.records.get(1);
  assert.equal(stored?.manicuristId, 10);
  assert.equal(stored?.notes, null);
  assert.equal(stored?.status, 'requested');

  const assignedApp = world.buildApp(buildActor({ id: 10, roles: ['manicurist'], storeId: 1 }));
  const approved = await request(assignedApp).post('/api/v1/appointments/1/approve');
  assert.equal(approved.status, 200);
});

test('approved appointments reject changing the assigned manicurist', async () => {
  const world = createAppointmentWorld();
  seedBaseAppointments(world);
  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const assigned = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });

  const adminChange = await request(world.buildApp(admin))
    .patch('/api/v1/appointments/2')
    .send({ manicuristId: 11 });
  assert.equal(adminChange.status, 409);
  assert.equal(adminChange.body.error.code, 'APPOINTMENT_MANICURIST_LOCKED');

  const assignedChange = await request(world.buildApp(assigned))
    .patch('/api/v1/appointments/2')
    .send({ manicuristId: 11 });
  assert.equal(assignedChange.status, 409);
  assert.equal(assignedChange.body.error.code, 'APPOINTMENT_MANICURIST_LOCKED');

  const stored = world.appointmentRepository.records.get(2);
  assert.equal(stored?.manicuristId, 10);
  assert.equal(stored?.approvedByUserId, 10);
  assert.equal(stored?.status, 'approved');
});

test('appointment updates reject overlaps excluding self and validate schedule changes', async () => {
  const world = createAppointmentWorld();
  seedBaseAppointments(world);
  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const app = world.buildApp(admin);

  const overlapping = await request(app)
    .patch('/api/v1/appointments/1')
    .send({ startsAt: '2026-12-21T16:30:00Z' });
  assert.equal(overlapping.status, 409);
  assert.equal(overlapping.body.error.code, 'APPOINTMENT_OVERLAP');

  const selfSameTime = await request(app)
    .patch('/api/v1/appointments/1')
    .send({ startsAt: '2026-12-21T15:00:00Z' });
  assert.equal(selfSameTime.status, 200);

  const adjacent = await request(app)
    .patch('/api/v1/appointments/1')
    .send({ startsAt: '2026-12-21T17:15:00Z' });
  assert.equal(adjacent.status, 200);
  assert.equal(adjacent.body.data.endsAt, '2026-12-21T18:00:00.000Z');

  const past = await request(app)
    .patch('/api/v1/appointments/1')
    .send({ startsAt: '2026-12-20T11:00:00Z' });
  assert.equal(past.status, 400);
  assert.equal(past.body.error.code, 'VALIDATION_ERROR');
});

test('appointment updates reject invalid references, protected fields and terminal states', async () => {
  const world = createAppointmentWorld();
  seedBaseAppointments(world);
  world.appointmentRepository.seedAppointment({
    id: 3,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    status: 'cancelled',
    startsAt: new Date('2026-12-22T15:00:00.000Z'),
    endsAt: new Date('2026-12-22T15:45:00.000Z'),
  });
  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const app = world.buildApp(admin);

  assert.equal((await request(app).patch('/api/v1/appointments/1').send({})).status, 400);
  assert.equal(
    (await request(app).patch('/api/v1/appointments/1').send({ storeId: 1 })).status,
    400,
  );
  assert.equal(
    (await request(app).patch('/api/v1/appointments/1').send({ clientId: 3 })).status,
    400,
  );

  const invalidService = await request(app).patch('/api/v1/appointments/1').send({ serviceId: 2 });
  assert.equal(invalidService.status, 400);
  assert.equal(invalidService.body.error.code, 'INVALID_SERVICE');

  const inactiveService = await request(app).patch('/api/v1/appointments/1').send({ serviceId: 3 });
  assert.equal(inactiveService.status, 400);
  assert.equal(inactiveService.body.error.code, 'INVALID_SERVICE');

  const invalidManicurist = await request(app)
    .patch('/api/v1/appointments/1')
    .send({ manicuristId: 20 });
  assert.equal(invalidManicurist.status, 400);
  assert.equal(invalidManicurist.body.error.code, 'INVALID_MANICURIST');

  const terminal = await request(app).patch('/api/v1/appointments/3').send({ notes: 'no debería' });
  assert.equal(terminal.status, 409);
  assert.equal(terminal.body.error.code, 'APPOINTMENT_NOT_EDITABLE');

  const otherStoreManicurist = buildActor({
    id: 20,
    roles: ['manicurist'],
    storeId: 2,
  });
  const otherStoreApp = world.buildApp(otherStoreManicurist);
  const outsideScope = await request(otherStoreApp)
    .patch('/api/v1/appointments/1')
    .send({ notes: 'ajena' });
  assert.equal(outsideScope.status, 404);
  assert.equal(
    (await request(app).patch('/api/v1/appointments/999').send({ notes: 'x' })).status,
    404,
  );
});
