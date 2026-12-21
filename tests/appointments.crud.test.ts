import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor } from './helpers/clientTestApp';
import { FUTURE_START, FIXED_NOW, createAppointmentWorld } from './helpers/appointmentWorld';

/**
 * Builds a standard valid appointment creation payload for store 1.
 *
 * @param overrides - Fields overriding the default payload.
 * @returns Creation payload.
 */
function validPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    startsAt: FUTURE_START.toISOString(),
    notes: '  primera visita  ',
    ...overrides,
  };
}

test('appointments and status catalog fail closed without authentication', async () => {
  const world = createAppointmentWorld();
  const app = world.buildApp(null);

  for (const path of ['/api/v1/appointments', '/api/v1/appointment-statuses']) {
    const response = await request(app).get(path);
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, 'UNAUTHORIZED');
    assert.equal(response.headers['cache-control'], 'no-store');
  }

  const create = await request(app).post('/api/v1/appointments').send(validPayload());
  assert.equal(create.status, 401);
});

test('clients create requested appointments with UTC endsAt from service duration', async () => {
  const world = createAppointmentWorld();
  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const app = world.buildApp(client);

  const payload = validPayload();
  delete payload.startsAt;
  const response = await request(app)
    .post('/api/v1/appointments')
    .send({ ...payload, starts_at: '2026-12-21T09:00:00-06:00' });

  assert.equal(response.status, 201);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.deepEqual(response.body.data, {
    id: 1,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    requestedByUserId: 30,
    statusId: 1,
    status: 'requested',
    approvedAt: null,
    approvedByUserId: null,
    startsAt: '2026-12-21T15:00:00.000Z',
    endsAt: '2026-12-21T15:45:00.000Z',
    notes: 'primera visita',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  assert.deepEqual(Object.keys(response.body.data).sort(), [
    'approvedAt',
    'approvedByUserId',
    'clientId',
    'createdAt',
    'endsAt',
    'id',
    'manicuristId',
    'notes',
    'requestedByUserId',
    'serviceId',
    'startsAt',
    'status',
    'statusId',
    'storeId',
    'updatedAt',
  ]);
});

test('store staff create approved appointments recording the assigned manicurist', async () => {
  const world = createAppointmentWorld();
  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const manicuristApp = world.buildApp(manicurist);
  const first = await request(manicuristApp).post('/api/v1/appointments').send({
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    startsAt: '2026-12-21T15:00:00Z',
  });

  assert.equal(first.status, 201);
  assert.equal(first.body.data.storeId, 1);
  assert.equal(first.body.data.status, 'approved');
  assert.equal(first.body.data.statusId, 2);
  assert.equal(first.body.data.approvedAt, FIXED_NOW.toISOString());
  assert.equal(first.body.data.approvedByUserId, 10);
  assert.equal(first.body.data.requestedByUserId, 10);

  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const adminApp = world.buildApp(admin);
  const second = await request(adminApp)
    .post('/api/v1/appointments')
    .send(validPayload({ startsAt: '2026-12-21T17:00:00Z', notes: null }));

  assert.equal(second.status, 201);
  assert.equal(second.body.data.status, 'approved');
  assert.equal(second.body.data.approvedByUserId, 10);
  assert.equal(second.body.data.requestedByUserId, 50);
});

test('clients cannot create appointments for unlinked clients or other stores', async () => {
  const world = createAppointmentWorld();
  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const app = world.buildApp(client);

  const unlinked = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ clientId: 3 }));
  assert.equal(unlinked.status, 403);
  assert.equal(unlinked.body.error.code, 'FORBIDDEN');

  const otherStoreClient = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ storeId: 2, clientId: 2, serviceId: 2, manicuristId: 20 }));
  assert.equal(otherStoreClient.status, 403);

  const mismatchedStore = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ storeId: 2, clientId: 1, serviceId: 2, manicuristId: 20 }));
  assert.equal(mismatchedStore.status, 400);
  assert.equal(mismatchedStore.body.error.code, 'INVALID_CLIENT');

  const missingStore = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ storeId: undefined }));
  assert.equal(missingStore.status, 400);
  assert.equal(missingStore.body.error.code, 'VALIDATION_ERROR');
});

test('clients receive the same 403 for unlinked missing, inactive and other-store clients', async () => {
  const world = createAppointmentWorld();
  world.clientRepository.seedClient({
    id: 5,
    storeId: 1,
    fullName: 'Inactiva',
    phone: '5555555555',
    active: false,
  });
  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const app = world.buildApp(client);

  const missing = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ clientId: 999 }));
  const inactive = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ clientId: 5 }));
  const otherStore = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ storeId: 2, clientId: 2, serviceId: 2, manicuristId: 20 }));

  for (const response of [missing, inactive, otherStore]) {
    assert.equal(response.status, 403);
    assert.deepEqual(response.body, { error: { code: 'FORBIDDEN', message: 'Forbidden' } });
  }
});

test('creation rejects clients, services and manicurists from another store', async () => {
  const world = createAppointmentWorld();
  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const app = world.buildApp(admin);

  const invalidClient = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ clientId: 2 }));
  assert.equal(invalidClient.status, 400);
  assert.equal(invalidClient.body.error.code, 'INVALID_CLIENT');

  const invalidService = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ serviceId: 2 }));
  assert.equal(invalidService.status, 400);
  assert.equal(invalidService.body.error.code, 'INVALID_SERVICE');

  const inactiveService = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ serviceId: 3 }));
  assert.equal(inactiveService.status, 400);
  assert.equal(inactiveService.body.error.code, 'INVALID_SERVICE');

  const wrongStoreManicurist = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ manicuristId: 20 }));
  assert.equal(wrongStoreManicurist.status, 400);
  assert.equal(wrongStoreManicurist.body.error.code, 'INVALID_MANICURIST');

  const unknownManicurist = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ manicuristId: 999 }));
  assert.equal(unknownManicurist.status, 400);
  assert.equal(unknownManicurist.body.error.code, 'INVALID_MANICURIST');
  assert.equal(unknownManicurist.body.error.stack, undefined);
});

test('creation rejects past start times and overlaps ignoring cancelled appointments', async () => {
  const world = createAppointmentWorld();
  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const app = world.buildApp(admin);

  const past = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ startsAt: '2026-12-20T11:59:59Z' }));
  assert.equal(past.status, 400);
  assert.equal(past.body.error.code, 'VALIDATION_ERROR');

  const first = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ startsAt: '2026-12-21T15:00:00Z' }));
  assert.equal(first.status, 201);

  const overlapping = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ startsAt: '2026-12-21T15:30:00Z' }));
  assert.equal(overlapping.status, 409);
  assert.equal(overlapping.body.error.code, 'APPOINTMENT_OVERLAP');

  const adjacent = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ startsAt: '2026-12-21T15:45:00Z' }));
  assert.equal(adjacent.status, 201);

  const otherManicurist = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ manicuristId: 11, startsAt: '2026-12-21T15:00:00Z' }));
  assert.equal(otherManicurist.status, 201);

  world.appointmentRepository.seedAppointment({
    id: 100,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    status: 'cancelled',
    startsAt: new Date('2026-12-21T18:00:00.000Z'),
    endsAt: new Date('2026-12-21T18:45:00.000Z'),
  });
  const overCancelled = await request(app)
    .post('/api/v1/appointments')
    .send(validPayload({ startsAt: '2026-12-21T18:00:00Z' }));
  assert.equal(overCancelled.status, 201);
});
