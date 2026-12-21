import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import type { RenderedServiceWorld } from './helpers/renderedServiceWorld';
import { buildActor } from './helpers/clientTestApp';
import { createRenderedServiceWorld } from './helpers/renderedServiceWorld';

/**
 * Seeds rendered services with private notes across two stores and clients.
 *
 * @param world - Billing test world.
 */
function seedSecurityWorld(world: RenderedServiceWorld): void {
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
    notes: 'Nota privada store1',
  });
  repository.seedRenderedService({
    id: 2,
    storeId: 1,
    clientId: 3,
    serviceId: 1,
    priceCents: 12000,
    paidAmountCents: 12000,
    issuedAt: new Date('2026-12-16T11:00:00.000Z'),
    notes: 'Nota visible staff',
  });
  repository.seedRenderedService({
    id: 3,
    storeId: 2,
    clientId: 2,
    serviceId: 2,
    priceCents: 20000,
    paidAmountCents: 0,
    issuedAt: new Date('2026-12-17T12:00:00.000Z'),
    notes: 'Nota privada store2',
  });
}

test('client accounts receive masked notes and cannot search notes', async () => {
  const world = createRenderedServiceWorld();
  seedSecurityWorld(world);
  const client = buildActor({
    id: 30,
    roles: ['client'],
    storeId: null,
    clientIds: [1, 2],
  });
  const app = world.buildApp(client);

  const list = await request(app).get('/api/v1/rendered-services');
  assert.equal(list.status, 200);
  assert.deepEqual(
    list.body.data.map((row: { id: number; notes: string | null }) => [row.id, row.notes]),
    [
      [3, null],
      [1, null],
    ],
  );

  const detail = await request(app).get('/api/v1/rendered-services/1');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.notes, null);

  const search = await request(app).get('/api/v1/rendered-services').query({ search: 'privada' });
  assert.equal(search.status, 403);
  assert.equal(search.body.error.code, 'FORBIDDEN');

  const searchWithStore = await request(app)
    .get('/api/v1/rendered-services')
    .query({ storeId: '1', search: 'privada' });
  assert.equal(searchWithStore.status, 403);
  assert.equal(searchWithStore.body.error.code, 'FORBIDDEN');
});

test('combined manicurist and client masks notes per record and forbids union search', async () => {
  const world = createRenderedServiceWorld();
  seedSecurityWorld(world);
  const combined = buildActor({
    id: 40,
    roles: ['manicurist', 'client'],
    storeId: 1,
    clientIds: [2],
  });
  const app = world.buildApp(combined);

  const list = await request(app).get('/api/v1/rendered-services');
  assert.equal(list.status, 200);
  assert.deepEqual(
    list.body.data.map((row: { id: number; notes: string | null }) => [row.id, row.notes]),
    [
      [3, null],
      [2, 'Nota visible staff'],
      [1, 'Nota privada store1'],
    ],
  );

  assert.equal((await request(app).get('/api/v1/rendered-services/3')).body.data.notes, null);
  assert.equal(
    (await request(app).get('/api/v1/rendered-services/1')).body.data.notes,
    'Nota privada store1',
  );

  const unionSearch = await request(app)
    .get('/api/v1/rendered-services')
    .query({ search: 'visible' });
  assert.equal(unionSearch.status, 403);
  assert.equal(unionSearch.body.error.code, 'FORBIDDEN');

  const ownStoreSearch = await request(app)
    .get('/api/v1/rendered-services')
    .query({ storeId: '1', search: 'visible' });
  assert.equal(ownStoreSearch.status, 200);
  assert.deepEqual(
    ownStoreSearch.body.data.map((row: { id: number }) => row.id),
    [2],
  );
  assert.equal(ownStoreSearch.body.data[0].notes, 'Nota visible staff');
});

test('admin and store manicurists can read notes and search within their scope', async () => {
  const world = createRenderedServiceWorld();
  seedSecurityWorld(world);
  const adminApp = world.buildApp();

  const adminDetail = await request(adminApp).get('/api/v1/rendered-services/1');
  assert.equal(adminDetail.body.data.notes, 'Nota privada store1');

  const adminSearch = await request(adminApp)
    .get('/api/v1/rendered-services')
    .query({ search: 'privada' });
  assert.equal(adminSearch.status, 200);
  assert.deepEqual(
    adminSearch.body.data.map((row: { id: number }) => row.id),
    [3, 1],
  );

  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const manicuristApp = world.buildApp(manicurist);
  const ownList = await request(manicuristApp).get('/api/v1/rendered-services');
  assert.equal(ownList.status, 200);
  assert.deepEqual(
    ownList.body.data.map((row: { id: number; notes: string | null }) => [row.id, row.notes]),
    [
      [2, 'Nota visible staff'],
      [1, 'Nota privada store1'],
    ],
  );

  const ownSearch = await request(manicuristApp)
    .get('/api/v1/rendered-services')
    .query({ search: 'privada' });
  assert.equal(ownSearch.status, 200);
  assert.deepEqual(
    ownSearch.body.data.map((row: { id: number }) => row.id),
    [1],
  );
});

test('clients without linked records still validate status filters before empty results', async () => {
  const world = createRenderedServiceWorld();
  seedSecurityWorld(world);
  const client = buildActor({ id: 31, roles: ['client'], storeId: null, clientIds: [] });
  const app = world.buildApp(client);

  const invalidStatus = await request(app)
    .get('/api/v1/rendered-services')
    .query({ status: 'unknown' });
  assert.equal(invalidStatus.status, 400);
  assert.equal(invalidStatus.body.error.code, 'INVALID_PAYMENT_STATUS');

  const invalidStatusId = await request(app)
    .get('/api/v1/rendered-services')
    .query({ paymentStatusId: '999' });
  assert.equal(invalidStatusId.status, 400);
  assert.equal(invalidStatusId.body.error.code, 'INVALID_PAYMENT_STATUS');

  const validEmpty = await request(app).get('/api/v1/rendered-services').query({ status: 'paid' });
  assert.equal(validEmpty.status, 200);
  assert.deepEqual(validEmpty.body.data, []);
  assert.equal(validEmpty.body.pagination.total, 0);

  const search = await request(app).get('/api/v1/rendered-services').query({ search: 'privada' });
  assert.equal(search.status, 403);
  assert.equal(search.body.error.code, 'FORBIDDEN');
});
