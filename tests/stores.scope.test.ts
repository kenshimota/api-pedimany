import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor } from './helpers/clientTestApp';
import { InMemoryServiceRepository } from './helpers/fakeServiceRepository';
import { InMemoryStoreManicuristDirectory } from './helpers/fakeStoreManicuristDirectory';
import { InMemoryStoreRepository } from './helpers/fakeStoreRepository';
import { createStoreTestApp } from './helpers/storeTestApp';

interface StoreScopeWorld {
  storeRepository: InMemoryStoreRepository;
  serviceRepository: InMemoryServiceRepository;
  manicuristDirectory: InMemoryStoreManicuristDirectory;
}

/**
 * Builds an in-memory store scope world with one active and one inactive store.
 *
 * @returns Fake repositories and directory.
 */
function createScopeWorld(): StoreScopeWorld {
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

test('clients list only active stores with public fields and active catalog', async () => {
  const world = createScopeWorld();
  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const app = createStoreTestApp({ ...world, actor: client });

  const list = await request(app).get('/api/v1/stores');
  assert.equal(list.status, 200);
  assert.equal(list.body.pagination.total, 1);
  assert.deepEqual(list.body.data[0], {
    id: 1,
    name: 'Sucursal Centro',
    address: 'Av. Central 100',
    phone: '5512345678',
  });
  assert.deepEqual(Object.keys(list.body.data[0]).sort(), ['address', 'id', 'name', 'phone']);

  const inactiveFilter = await request(app).get('/api/v1/stores').query({ active: 'false' });
  assert.equal(inactiveFilter.status, 403);
  assert.equal(inactiveFilter.body.error.code, 'FORBIDDEN');

  const search = await request(app).get('/api/v1/stores').query({ search: 'centro' });
  assert.equal(search.status, 200);
  assert.equal(search.body.pagination.total, 1);

  const detail = await request(app).get('/api/v1/stores/1');
  assert.equal(detail.status, 200);
  assert.deepEqual(Object.keys(detail.body.data).sort(), [
    'address',
    'id',
    'manicurists',
    'name',
    'phone',
    'services',
  ]);
  assert.deepEqual(detail.body.data.manicurists, [{ id: 10, fullName: 'Ana Manicurista' }]);
  assert.deepEqual(
    detail.body.data.services.map((item: { id: number }) => item.id),
    [1],
  );

  assert.equal((await request(app).get('/api/v1/stores/2')).status, 404);
  assert.equal((await request(app).get('/api/v1/stores/2/services')).status, 404);
  assert.equal((await request(app).get('/api/v1/stores/2/manicurists')).status, 404);
});

test('non-admin actors cannot write stores or query inactive ones', async () => {
  const world = createScopeWorld();

  for (const actor of [
    buildActor({ id: 10, roles: ['manicurist'], storeId: 1 }),
    buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] }),
  ]) {
    const app = createStoreTestApp({ ...world, actor });

    const create = await request(app).post('/api/v1/stores').send({ name: 'Nueva' });
    assert.equal(create.status, 403);
    assert.equal(create.body.error.code, 'FORBIDDEN');

    const update = await request(app).patch('/api/v1/stores/1').send({ name: 'Cambio' });
    assert.equal(update.status, 403);

    const remove = await request(app).delete('/api/v1/stores/1');
    assert.equal(remove.status, 403);

    const inactiveFilter = await request(app).get('/api/v1/stores').query({ active: 'false' });
    assert.equal(inactiveFilter.status, 403);
  }

  const unknownRole = createStoreTestApp({ ...world, actor: buildActor({ roles: [] }) });
  assert.equal((await request(unknownRole).get('/api/v1/stores')).status, 403);
  assert.equal((await request(unknownRole).get('/api/v1/stores/1')).status, 403);
});

test('manicurists see active store catalog without leaking inactive records', async () => {
  const world = createScopeWorld();
  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const app = createStoreTestApp({ ...world, actor: manicurist });

  const list = await request(app).get('/api/v1/stores');
  assert.equal(list.status, 200);
  assert.equal(list.body.pagination.total, 1);
  assert.equal(list.body.data[0].active, undefined);

  const detail = await request(app).get('/api/v1/stores/1');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.active, undefined);
  assert.deepEqual(
    detail.body.data.services.map((item: { id: number }) => item.id),
    [1],
  );

  assert.equal((await request(app).get('/api/v1/stores/2')).status, 404);
});

test('admins keep full store fields and visibility of inactive stores', async () => {
  const world = createScopeWorld();
  const admin = buildActor({ id: 1, roles: ['admin'], storeId: null });
  const app = createStoreTestApp({ ...world, actor: admin });

  const list = await request(app).get('/api/v1/stores');
  assert.equal(list.body.pagination.total, 2);
  assert.equal(list.body.data[0].active !== undefined, true);

  const inactiveDetail = await request(app).get('/api/v1/stores/2');
  assert.equal(inactiveDetail.status, 200);
  assert.equal(inactiveDetail.body.data.active, false);
  assert.deepEqual(inactiveDetail.body.data.manicurists, [{ id: 20, fullName: 'Luz Manicurista' }]);
  assert.deepEqual(
    inactiveDetail.body.data.services.map((item: { id: number }) => item.id),
    [3],
  );
});
