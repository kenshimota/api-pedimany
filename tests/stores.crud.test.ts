import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor } from './helpers/clientTestApp';
import { InMemoryServiceRepository } from './helpers/fakeServiceRepository';
import { InMemoryStoreManicuristDirectory } from './helpers/fakeStoreManicuristDirectory';
import { InMemoryStoreRepository } from './helpers/fakeStoreRepository';
import { createStoreTestApp } from './helpers/storeTestApp';

interface StoreWorld {
  storeRepository: InMemoryStoreRepository;
  serviceRepository: InMemoryServiceRepository;
  manicuristDirectory: InMemoryStoreManicuristDirectory;
}

/**
 * Builds an in-memory store test world with stores, services and manicurists.
 *
 * @returns Fake repositories and directory for store tests.
 */
function createStoreWorld(): StoreWorld {
  const storeRepository = new InMemoryStoreRepository();
  const serviceRepository = new InMemoryServiceRepository();
  const manicuristDirectory = new InMemoryStoreManicuristDirectory();

  storeRepository.seedStore({
    id: 1,
    name: 'Sucursal Centro',
    address: 'Av. Central 100',
    phone: '5512345678',
  });
  storeRepository.seedStore({
    id: 2,
    name: 'Sucursal Norte',
    address: 'Calle Norte 200',
    phone: '5598765432',
    active: false,
  });
  serviceRepository.seedService({
    id: 1,
    storeId: 1,
    categoryId: 1,
    name: 'Manicura',
    priceCents: 10000,
    durationMinutes: 45,
  });
  serviceRepository.seedService({
    id: 2,
    storeId: 1,
    categoryId: 1,
    name: 'Manicura antigua',
    priceCents: 9000,
    durationMinutes: 40,
    active: false,
  });
  serviceRepository.seedService({
    id: 3,
    storeId: 2,
    categoryId: 1,
    name: 'Pedicura',
    priceCents: 20000,
    durationMinutes: 60,
  });
  manicuristDirectory.register(1, { id: 10, fullName: 'Ana Manicurista' });
  manicuristDirectory.register(2, { id: 20, fullName: 'Luz Manicurista' });

  return { storeRepository, serviceRepository, manicuristDirectory };
}

test('stores routes fail closed without authentication middleware', async () => {
  const world = createStoreWorld();
  const app = createStoreTestApp({ ...world, actor: null });

  for (const path of ['/api/v1/stores', '/api/v1/stores/1', '/api/v1/stores/1/services']) {
    const response = await request(app).get(path);
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, 'UNAUTHORIZED');
    assert.equal(response.headers['cache-control'], 'no-store');
  }

  const create = await request(app).post('/api/v1/stores').send({ name: 'Nueva' });
  assert.equal(create.status, 401);
});

test('admins create normalized stores with public fields and audit timestamps', async () => {
  const world = createStoreWorld();
  const app = createStoreTestApp({ ...world });

  const response = await request(app).post('/api/v1/stores').send({
    name: '  Sucursal   Sur  ',
    address: '  Calle Sur 300  ',
    phone: '+52 (55) 1234-5678',
  });

  assert.equal(response.status, 201);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.deepEqual(response.body.data, {
    id: 3,
    name: 'Sucursal Sur',
    address: 'Calle Sur 300',
    phone: '+525512345678',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  assert.deepEqual(Object.keys(response.body.data).sort(), [
    'active',
    'address',
    'createdAt',
    'id',
    'name',
    'phone',
    'updatedAt',
  ]);
});

test('store creation and update validation rejects invalid values and unknown fields', async () => {
  const world = createStoreWorld();
  const app = createStoreTestApp({ ...world });

  for (const payload of [
    {},
    { name: '   ' },
    { name: 'x'.repeat(151) },
    { name: 'Tienda', address: 'x'.repeat(1001) },
    { name: 'Tienda', phone: 'abc' },
    { name: 'Tienda', phone: '123' },
    { name: 'Tienda', active: true },
    { name: 'Tienda', extra: true },
  ]) {
    const response = await request(app).post('/api/v1/stores').send(payload);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    assert.equal(response.body.error.stack, undefined);
  }

  assert.equal((await request(app).post('/api/v1/stores').send({ name: 5 })).status, 400);
  assert.equal((await request(app).get('/api/v1/stores/abc')).status, 400);
  assert.equal((await request(app).get('/api/v1/stores/0')).status, 400);
  assert.equal((await request(app).patch('/api/v1/stores/1').send({})).status, 400);
  assert.equal((await request(app).patch('/api/v1/stores/1').send({ extra: 1 })).status, 400);
  assert.equal((await request(app).patch('/api/v1/stores/1').send({ active: 'no' })).status, 400);
});

test('admins list stores with search, active filter and pagination', async () => {
  const world = createStoreWorld();
  const app = createStoreTestApp({ ...world });

  const all = await request(app).get('/api/v1/stores');
  assert.equal(all.status, 200);
  assert.equal(all.body.pagination.total, 2);
  assert.ok(all.body.data.every((item: { active?: boolean }) => typeof item.active === 'boolean'));

  const active = await request(app).get('/api/v1/stores').query({ active: 'true' });
  assert.equal(active.body.pagination.total, 1);
  assert.equal(active.body.data[0].id, 1);

  const inactive = await request(app).get('/api/v1/stores').query({ active: 'false' });
  assert.equal(inactive.body.pagination.total, 1);
  assert.equal(inactive.body.data[0].id, 2);

  const byName = await request(app).get('/api/v1/stores').query({ search: 'centro' });
  assert.equal(byName.body.pagination.total, 1);

  const byAddress = await request(app).get('/api/v1/stores').query({ q: 'Norte' });
  assert.equal(byAddress.body.pagination.total, 1);
  assert.equal(byAddress.body.data[0].id, 2);

  const byPhone = await request(app).get('/api/v1/stores').query({ search: '9876' });
  assert.equal(byPhone.body.pagination.total, 1);

  const page = await request(app).get('/api/v1/stores').query({ page: 2, page_size: 1 });
  assert.equal(page.body.data.length, 1);
  assert.deepEqual(page.body.pagination, { page: 2, pageSize: 1, total: 2, totalPages: 2 });

  assert.equal((await request(app).get('/api/v1/stores').query({ unknown: 'x' })).status, 400);
});

test('store detail exposes only active services and manicurists of that store', async () => {
  const world = createStoreWorld();
  const app = createStoreTestApp({ ...world });

  const detail = await request(app).get('/api/v1/stores/1');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.id, 1);
  assert.equal(detail.body.data.active, true);
  assert.deepEqual(detail.body.data.manicurists, [{ id: 10, fullName: 'Ana Manicurista' }]);
  assert.deepEqual(
    detail.body.data.services.map((item: { id: number }) => item.id),
    [1],
  );

  const otherDetail = await request(app).get('/api/v1/stores/2');
  assert.equal(otherDetail.status, 200);
  assert.deepEqual(otherDetail.body.data.manicurists, [{ id: 20, fullName: 'Luz Manicurista' }]);
  assert.deepEqual(
    otherDetail.body.data.services.map((item: { id: number }) => item.id),
    [3],
  );

  const manicurists = await request(app).get('/api/v1/stores/1/manicurists');
  assert.equal(manicurists.status, 200);
  assert.deepEqual(manicurists.body.data, [{ id: 10, fullName: 'Ana Manicurista' }]);

  const services = await request(app).get('/api/v1/stores/1/services');
  assert.equal(services.status, 200);
  assert.equal(services.body.data.length, 1);
  assert.equal(services.body.data[0].storeId, 1);

  assert.equal((await request(app).get('/api/v1/stores/99')).status, 404);
  assert.equal((await request(app).get('/api/v1/stores/99/services')).status, 404);
});

test('admins update, deactivate and reactivate stores with logical deletion', async () => {
  const world = createStoreWorld();
  const app = createStoreTestApp({ ...world });

  const updated = await request(app).patch('/api/v1/stores/1').send({
    name: '  Centro   Renovado ',
    address: '',
    phone: '55 1111 2222',
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.name, 'Centro Renovado');
  assert.equal(updated.body.data.address, null);
  assert.equal(updated.body.data.phone, '5511112222');

  const deleted = await request(app).delete('/api/v1/stores/1');
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.data.active, false);
  assert.equal(world.storeRepository.records.size, 2);

  const reactivated = await request(app).patch('/api/v1/stores/1').send({ active: true });
  assert.equal(reactivated.status, 200);
  assert.equal(reactivated.body.data.active, true);

  assert.equal((await request(app).patch('/api/v1/stores/1').send({ phone: null })).status, 200);
  assert.equal((await request(app).patch('/api/v1/stores/99').send({ name: 'Nada' })).status, 404);
  assert.equal((await request(app).delete('/api/v1/stores/99')).status, 404);
});

test('admin store scope remains global even when the actor has a store_id', async () => {
  const world = createStoreWorld();
  const storeAdmin = buildActor({ id: 5, roles: ['admin'], storeId: 1 });
  const app = createStoreTestApp({ ...world, actor: storeAdmin });

  const inactive = await request(app).get('/api/v1/stores').query({ active: 'false' });
  assert.equal(inactive.status, 200);
  assert.equal(inactive.body.pagination.total, 1);

  const updated = await request(app).patch('/api/v1/stores/2').send({ name: 'Norte act' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.id, 2);

  const created = await request(app).post('/api/v1/stores').send({ name: 'Sucursal Oeste' });
  assert.equal(created.status, 201);
});
