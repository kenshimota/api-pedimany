import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import type { RenderedServiceWorld } from './helpers/renderedServiceWorld';
import { buildActor } from './helpers/clientTestApp';
import { createRenderedServiceWorld } from './helpers/renderedServiceWorld';

/**
 * Seeds rendered services across two stores, clients and payment states.
 *
 * @param world - Billing test world.
 */
function seedListWorld(world: RenderedServiceWorld): void {
  const repository = world.renderedServiceRepository;

  repository.seedRenderedService({
    id: 1,
    storeId: 1,
    appointmentId: 1,
    clientId: 1,
    serviceId: 1,
    priceCents: 10000,
    paidAmountCents: 0,
    issuedAt: new Date('2026-12-15T10:00:00.000Z'),
    notes: 'Manicura clásica',
  });
  repository.seedRenderedService({
    id: 2,
    storeId: 1,
    clientId: 3,
    serviceId: 1,
    priceCents: 12000,
    paidAmountCents: 12000,
    issuedAt: new Date('2026-12-16T11:00:00.000Z'),
    notes: 'Semipermanente',
  });
  repository.seedRenderedService({
    id: 3,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    priceCents: 8000,
    paidAmountCents: 3000,
    issuedAt: new Date('2026-12-17T12:00:00.000Z'),
    notes: 'Pedicura spa',
  });
  repository.seedRenderedService({
    id: 4,
    storeId: 2,
    clientId: 2,
    serviceId: 2,
    priceCents: 20000,
    paidAmountCents: 0,
    issuedAt: new Date('2026-12-18T13:00:00.000Z'),
    notes: 'Otra tienda',
  });
}

/**
 * Reads rendered service ids from a list response.
 *
 * @param response - Supertest response.
 * @returns Ordered ids.
 */
function idsOf(response: request.Response): number[] {
  return (response.body.data as Array<{ id: number }>).map((row) => row.id);
}

test('rendered services list filters by store, client, appointment, service, status and dates', async () => {
  const world = createRenderedServiceWorld();
  seedListWorld(world);
  const app = world.buildApp();

  const all = await request(app).get('/api/v1/rendered-services');
  assert.equal(all.status, 200);
  assert.equal(all.headers['cache-control'], 'no-store');
  assert.deepEqual(idsOf(all), [4, 3, 2, 1]);
  assert.equal(all.body.pagination.total, 4);

  const byStore = await request(app).get('/api/v1/rendered-services').query({ store_id: '2' });
  assert.deepEqual(idsOf(byStore), [4]);

  const byClient = await request(app).get('/api/v1/rendered-services').query({ clientId: '1' });
  assert.deepEqual(idsOf(byClient), [3, 1]);

  const byAppointment = await request(app)
    .get('/api/v1/rendered-services')
    .query({ appointmentId: '1' });
  assert.deepEqual(idsOf(byAppointment), [1]);

  const byService = await request(app).get('/api/v1/rendered-services').query({ serviceId: '2' });
  assert.deepEqual(idsOf(byService), [4]);

  const byStatusName = await request(app)
    .get('/api/v1/rendered-services')
    .query({ status: 'partial' });
  assert.deepEqual(idsOf(byStatusName), [3]);

  const byStatusId = await request(app)
    .get('/api/v1/rendered-services')
    .query({ paymentStatusId: '1' });
  assert.deepEqual(idsOf(byStatusId), [4, 1]);

  const byStatusAlias = await request(app)
    .get('/api/v1/rendered-services')
    .query({ statusId: '3' });
  assert.deepEqual(idsOf(byStatusAlias), [2]);

  const byDate = await request(app).get('/api/v1/rendered-services').query({ date: '2026-12-17' });
  assert.deepEqual(idsOf(byDate), [3]);

  const byRange = await request(app)
    .get('/api/v1/rendered-services')
    .query({ from: '2026-12-16T11:00:00Z', to: '2026-12-17T12:00:00Z' });
  assert.deepEqual(idsOf(byRange), [3, 2]);

  const pending = await request(app).get('/api/v1/rendered-services').query({ unpaid: 'true' });
  assert.deepEqual(idsOf(pending), [4, 3, 1]);

  const pendingAlias = await request(app)
    .get('/api/v1/rendered-services')
    .query({ pending: 'true' });
  assert.deepEqual(idsOf(pendingAlias), [4, 3, 1]);

  const fullyPaid = await request(app).get('/api/v1/rendered-services').query({ unpaid: 'false' });
  assert.deepEqual(idsOf(fullyPaid), [2]);

  const bySearch = await request(app).get('/api/v1/rendered-services').query({ search: 'semi' });
  assert.deepEqual(idsOf(bySearch), [2]);

  const page = await request(app)
    .get('/api/v1/rendered-services')
    .query({ page: '2', pageSize: '2' });
  assert.deepEqual(idsOf(page), [2, 1]);
  assert.deepEqual(page.body.pagination, { page: 2, pageSize: 2, total: 4, totalPages: 2 });
});

test('rendered services list validates query parameters and payment status filters', async () => {
  const world = createRenderedServiceWorld();
  seedListWorld(world);
  const app = world.buildApp();

  const invalidQueries: Array<[Record<string, string>, string]> = [
    [{ unexpected: '1' }, 'VALIDATION_ERROR'],
    [{ status: 'unknown' }, 'INVALID_PAYMENT_STATUS'],
    [{ paymentStatusId: '999' }, 'INVALID_PAYMENT_STATUS'],
    [{ status: 'partial', paymentStatusId: '1' }, 'VALIDATION_ERROR'],
    [{ date: '2026-12-17', from: '2026-12-16' }, 'VALIDATION_ERROR'],
    [{ from: '2026-12-18', to: '2026-12-17' }, 'VALIDATION_ERROR'],
    [{ unpaid: 'true', pending: 'false' }, 'VALIDATION_ERROR'],
    [{ unpaid: 'maybe' }, 'VALIDATION_ERROR'],
  ];

  for (const [query, code] of invalidQueries) {
    const response = await request(app).get('/api/v1/rendered-services').query(query);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, code);
  }
});

test('rendered services enforce manicurist, client and combined role scope', async () => {
  const world = createRenderedServiceWorld();
  seedListWorld(world);

  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const manicuristApp = world.buildApp(manicurist);
  const ownStore = await request(manicuristApp).get('/api/v1/rendered-services');
  assert.deepEqual(idsOf(ownStore), [3, 2, 1]);

  const otherStore = await request(manicuristApp)
    .get('/api/v1/rendered-services')
    .query({ storeId: '2' });
  assert.equal(otherStore.status, 403);
  assert.equal(otherStore.body.error.code, 'FORBIDDEN');
  assert.equal((await request(manicuristApp).get('/api/v1/rendered-services/4')).status, 404);
  assert.equal((await request(manicuristApp).get('/api/v1/rendered-services/1')).status, 200);
  assert.equal(
    (await request(manicuristApp).get('/api/v1/rendered-services/4/payments')).status,
    404,
  );

  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const clientApp = world.buildApp(client);
  const linked = await request(clientApp).get('/api/v1/rendered-services');
  assert.deepEqual(idsOf(linked), [3, 1]);

  const forbiddenClient = await request(clientApp)
    .get('/api/v1/rendered-services')
    .query({ clientId: '3' });
  assert.equal(forbiddenClient.status, 403);

  const otherStoreClient = await request(clientApp)
    .get('/api/v1/rendered-services')
    .query({ storeId: '2' });
  assert.equal(otherStoreClient.status, 200);
  assert.deepEqual(idsOf(otherStoreClient), []);

  assert.equal((await request(clientApp).get('/api/v1/rendered-services/1')).status, 200);
  assert.equal((await request(clientApp).get('/api/v1/rendered-services/1/payments')).status, 200);
  assert.equal((await request(clientApp).get('/api/v1/rendered-services/2')).status, 404);
  assert.equal((await request(clientApp).get('/api/v1/rendered-services/4')).status, 404);

  const combined = buildActor({
    id: 40,
    roles: ['manicurist', 'client'],
    storeId: 1,
    clientIds: [2],
  });
  const combinedList = await request(world.buildApp(combined)).get('/api/v1/rendered-services');
  assert.deepEqual(idsOf(combinedList), [4, 3, 2, 1]);

  assert.equal((await request(world.buildApp()).get('/api/v1/rendered-services/999')).status, 404);
});
