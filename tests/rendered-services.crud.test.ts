import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor } from './helpers/clientTestApp';
import { FIXED_NOW, createRenderedServiceWorld } from './helpers/renderedServiceWorld';

test('rendered services routes fail closed without authentication', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp(null);

  const requests = [
    request(app).get('/api/v1/rendered-services'),
    request(app).post('/api/v1/rendered-services').send({ storeId: 1, clientId: 1, serviceId: 1 }),
    request(app).get('/api/v1/rendered-services/1'),
    request(app).get('/api/v1/rendered-services/1/payments'),
    request(app).post('/api/v1/rendered-services/1/payments').send({
      amountCents: 1000,
      paymentMethodId: 1,
    }),
  ];

  for (const response of await Promise.all(requests)) {
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, 'UNAUTHORIZED');
    assert.equal(response.headers['cache-control'], 'no-store');
  }
});

test('staff emit unpaid rendered services with the catalog price snapshot', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();

  const response = await request(app).post('/api/v1/rendered-services').send({
    store_id: 1,
    client_id: 1,
    service_id: 1,
    appointment_id: 1,
    notes: '  primera visita  ',
  });

  assert.equal(response.status, 201);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.body.data.appointmentId, 1);
  assert.equal(response.body.data.priceCents, 10000);
  assert.equal(response.body.data.paidAmountCents, 0);
  assert.equal(response.body.data.paymentStatusId, 1);
  assert.equal(response.body.data.paymentStatus, 'unpaid');
  assert.equal(response.body.data.issuedAt, FIXED_NOW.toISOString());
  assert.equal(response.body.data.notes, 'primera visita');
  assert.deepEqual(response.body.data.payments, []);

  world.serviceRepository.seedService({
    id: 1,
    storeId: 1,
    categoryId: 1,
    name: 'Manicura',
    priceCents: 15000,
    durationMinutes: 45,
  });
  const detail = await request(app).get('/api/v1/rendered-services/1');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.priceCents, 10000);
});

test('emission calculates partial and paid statuses from the initial payment', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();

  const partial = await request(app).post('/api/v1/rendered-services').send({
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    paidAmountCents: 5000,
    paymentMethodId: 2,
    issuedAt: '2026-12-19T21:00:00-06:00',
    appointmentId: null,
  });
  assert.equal(partial.status, 201);
  assert.equal(partial.body.data.appointmentId, null);
  assert.equal(partial.body.data.priceCents, 10000);
  assert.equal(partial.body.data.paidAmountCents, 5000);
  assert.equal(partial.body.data.paymentStatusId, 2);
  assert.equal(partial.body.data.paymentStatus, 'partial');
  assert.equal(partial.body.data.issuedAt, '2026-12-20T03:00:00.000Z');
  assert.equal(partial.body.data.payments.length, 1);
  assert.equal(partial.body.data.payments[0].amountCents, 5000);
  assert.equal(partial.body.data.payments[0].paymentMethod, 'card');
  assert.equal(partial.body.data.payments[0].paidAt, '2026-12-20T03:00:00.000Z');

  const paid = await request(app).post('/api/v1/rendered-services').send({
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    paid_amount_cents: 10000,
    payment_method_id: 1,
  });
  assert.equal(paid.status, 201);
  assert.equal(paid.body.data.paymentStatusId, 3);
  assert.equal(paid.body.data.paymentStatus, 'paid');
  assert.equal(paid.body.data.payments[0].paymentMethod, 'cash');
});

test('emission derives price from the catalog and zero-price services start paid', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();
  world.serviceRepository.seedService({
    id: 4,
    storeId: 1,
    categoryId: 1,
    name: 'Gratis',
    priceCents: 0,
    durationMinutes: 15,
  });

  for (const payload of [
    { storeId: 1, clientId: 1, serviceId: 1, priceCents: 1 },
    { storeId: 1, clientId: 1, serviceId: 1, price_cents: 1 },
  ]) {
    const response = await request(app).post('/api/v1/rendered-services').send(payload);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  }
  assert.equal(world.renderedServiceRepository.records.size, 0);

  const free = await request(app).post('/api/v1/rendered-services').send({
    storeId: 1,
    clientId: 1,
    serviceId: 4,
  });
  assert.equal(free.status, 201);
  assert.equal(free.body.data.priceCents, 0);
  assert.equal(free.body.data.paidAmountCents, 0);
  assert.equal(free.body.data.paymentStatusId, 3);
  assert.equal(free.body.data.paymentStatus, 'paid');

  const pending = await request(app).get('/api/v1/rendered-services').query({ unpaid: 'true' });
  assert.equal(pending.body.pagination.total, 0);
  const pendingAlias = await request(app)
    .get('/api/v1/rendered-services')
    .query({ pending: 'true' });
  assert.equal(pendingAlias.body.pagination.total, 0);
  const paidList = await request(app).get('/api/v1/rendered-services').query({ unpaid: 'false' });
  assert.equal(paidList.body.pagination.total, 1);
});

test('emission rejects clients, services and appointments from another store', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();

  const cases: Array<[Record<string, unknown>, string]> = [
    [{ storeId: 1, clientId: 2, serviceId: 1 }, 'INVALID_CLIENT'],
    [{ storeId: 1, clientId: 4, serviceId: 1 }, 'INVALID_CLIENT'],
    [{ storeId: 1, clientId: 1, serviceId: 2 }, 'INVALID_SERVICE'],
    [{ storeId: 1, clientId: 1, serviceId: 3 }, 'INVALID_SERVICE'],
    [{ storeId: 1, clientId: 1, serviceId: 1, appointmentId: 2 }, 'INVALID_APPOINTMENT'],
    [{ storeId: 1, clientId: 1, serviceId: 1, appointmentId: 3 }, 'INVALID_APPOINTMENT'],
    [{ storeId: 1, clientId: 1, serviceId: 1, appointmentId: 999 }, 'INVALID_APPOINTMENT'],
  ];

  for (const [payload, code] of cases) {
    const response = await request(app).post('/api/v1/rendered-services').send(payload);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, code);
    assert.equal(response.body.error.stack, undefined);
  }

  assert.equal(world.renderedServiceRepository.records.size, 0);
});

test('invalid appointment references return an identical generic error', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();
  const appointmentIds = [2, 3, 999];

  for (const appointmentId of appointmentIds) {
    const response = await request(app).post('/api/v1/rendered-services').send({
      storeId: 1,
      clientId: 1,
      serviceId: 1,
      appointmentId,
    });
    assert.equal(response.status, 400);
    assert.deepEqual(response.body, {
      error: {
        code: 'INVALID_APPOINTMENT',
        message: 'appointmentId is not valid for storeId and clientId',
      },
    });
  }
});

test('emission enforces staff role and store scope', async () => {
  const world = createRenderedServiceWorld();
  const adminApp = world.buildApp();
  const missingStore = await request(adminApp).post('/api/v1/rendered-services').send({
    clientId: 1,
    serviceId: 1,
  });
  assert.equal(missingStore.status, 400);
  assert.equal(missingStore.body.error.code, 'VALIDATION_ERROR');

  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const manicuristApp = world.buildApp(manicurist);
  const ownStore = await request(manicuristApp).post('/api/v1/rendered-services').send({
    clientId: 1,
    serviceId: 1,
  });
  assert.equal(ownStore.status, 201);
  assert.equal(ownStore.body.data.storeId, 1);

  const otherStore = await request(manicuristApp)
    .post('/api/v1/rendered-services')
    .send({ storeId: 2, clientId: 2, serviceId: 2 });
  assert.equal(otherStore.status, 403);
  assert.equal(otherStore.body.error.code, 'FORBIDDEN');

  const noStore = buildActor({ id: 99, roles: ['manicurist'], storeId: null });
  const noStoreResponse = await request(world.buildApp(noStore))
    .post('/api/v1/rendered-services')
    .send({ clientId: 1, serviceId: 1 });
  assert.equal(noStoreResponse.status, 403);

  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const clientResponse = await request(world.buildApp(client))
    .post('/api/v1/rendered-services')
    .send({ storeId: 1, clientId: 1, serviceId: 1 });
  assert.equal(clientResponse.status, 403);
  assert.equal(clientResponse.body.error.code, 'FORBIDDEN');
});
