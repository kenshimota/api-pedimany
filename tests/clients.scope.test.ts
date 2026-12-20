import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor, createClientTestApp } from './helpers/clientTestApp';
import { InMemoryClientRepository } from './helpers/fakeClientRepository';

test('manicurists create and list only clients from their assigned store', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({ storeId: 1, fullName: 'Ana', phone: '5511111111' });
  repository.seedClient({ storeId: 2, fullName: 'Luz', phone: '5522222222' });
  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const app = createClientTestApp(repository, manicurist);

  const defaultStore = await request(app)
    .post('/api/v1/clients')
    .send({ fullName: 'Sol', phone: '5533333333' });
  assert.equal(defaultStore.status, 201);
  assert.equal(defaultStore.body.data.storeId, 1);

  const sameStore = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Mia', phone: '5544444444' });
  assert.equal(sameStore.status, 201);

  const otherStore = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 2, fullName: 'Eva', phone: '5555555555' });
  assert.equal(otherStore.status, 403);
  assert.equal(otherStore.body.error.code, 'FORBIDDEN');

  const list = await request(app).get('/api/v1/clients');
  assert.equal(list.status, 200);
  assert.equal(list.body.pagination.total, 3);
  assert.ok(list.body.data.every((item: { storeId: number }) => item.storeId === 1));

  const crossStoreFilter = await request(app).get('/api/v1/clients').query({ storeId: 2 });
  assert.equal(crossStoreFilter.status, 403);
});

test('manicurists cannot read, update or deactivate clients from another store', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({ id: 1, storeId: 1, fullName: 'Ana', phone: '5511111111' });
  repository.seedClient({ id: 2, storeId: 2, fullName: 'Luz', phone: '5522222222' });
  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const app = createClientTestApp(repository, manicurist);

  assert.equal((await request(app).get('/api/v1/clients/1')).status, 200);
  assert.equal((await request(app).get('/api/v1/clients/2')).status, 404);
  assert.equal((await request(app).patch('/api/v1/clients/2').send({ notes: 'nope' })).status, 404);
  assert.equal((await request(app).delete('/api/v1/clients/2')).status, 404);
  assert.equal((await request(app).patch('/api/v1/clients/1').send({ notes: 'ok' })).status, 200);
  assert.equal((await request(app).delete('/api/v1/clients/1')).status, 200);
});

test('manicurists without a store and actors without valid roles are rejected', async () => {
  const repository = new InMemoryClientRepository();
  const noStoreApp = createClientTestApp(
    repository,
    buildActor({ roles: ['manicurist'], storeId: null }),
  );
  assert.equal((await request(noStoreApp).get('/api/v1/clients')).status, 403);

  const unknownRoleApp = createClientTestApp(repository, buildActor({ roles: [] }));
  assert.equal((await request(unknownRoleApp).get('/api/v1/clients')).status, 403);
});

test('clients only list and access their own linked records across stores', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({ id: 1, storeId: 1, fullName: 'Ana', phone: '5511111111' });
  repository.seedClient({ id: 2, storeId: 2, fullName: 'Ana', phone: '5522222222' });
  repository.seedClient({ id: 3, storeId: 1, fullName: 'Otra', phone: '5533333333' });
  const client = buildActor({ id: 20, roles: ['client'], storeId: null, clientIds: [1, 2] });
  const app = createClientTestApp(repository, client);

  const list = await request(app).get('/api/v1/clients');
  assert.equal(list.status, 200);
  assert.deepEqual(
    list.body.data.map((item: { id: number }) => item.id),
    [1, 2],
  );

  const storeFiltered = await request(app).get('/api/v1/clients').query({ storeId: 1 });
  assert.equal(storeFiltered.body.pagination.total, 1);
  assert.equal(storeFiltered.body.data[0].id, 1);

  repository.seedLink(1, 20);
  repository.seedLink(1, 99);
  const ownDetail = await request(app).get('/api/v1/clients/1');
  assert.equal(ownDetail.status, 200);
  assert.deepEqual(ownDetail.body.data.userLinks, [{ id: 1, userId: 20 }]);
  assert.equal((await request(app).get('/api/v1/clients/3')).status, 404);
  assert.equal(
    (await request(app).patch('/api/v1/clients/2').send({ fullName: 'Ana Propia' })).status,
    200,
  );
  assert.equal(
    (await request(app).patch('/api/v1/clients/3').send({ fullName: 'No mía' })).status,
    404,
  );
});

test('clients cannot create or deactivate records and empty links yield an empty list', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({ id: 1, storeId: 1, fullName: 'Ana', phone: '5511111111' });
  const linkedClient = buildActor({ roles: ['client'], storeId: null, clientIds: [1] });
  const app = createClientTestApp(repository, linkedClient);

  const create = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Nueva', phone: '5544444444' });
  assert.equal(create.status, 403);

  const deactivate = await request(app).delete('/api/v1/clients/1');
  assert.equal(deactivate.status, 403);
  assert.equal(repository.records.get(1)?.active, true);

  const unlinkedClient = buildActor({ roles: ['client'], storeId: null, clientIds: [] });
  const unlinkedApp = createClientTestApp(repository, unlinkedClient);
  const emptyList = await request(unlinkedApp).get('/api/v1/clients');
  assert.equal(emptyList.status, 200);
  assert.deepEqual(emptyList.body.data, []);
  assert.deepEqual(emptyList.body.pagination, {
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  });
});

test('admins keep global access while storeId ambiguity is rejected on create', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({ id: 1, storeId: 1, fullName: 'Ana', phone: '5511111111' });
  repository.seedClient({ id: 2, storeId: 2, fullName: 'Luz', phone: '5522222222' });
  const admin = buildActor({ roles: ['admin'], storeId: null });
  const app = createClientTestApp(repository, admin);

  const all = await request(app).get('/api/v1/clients');
  assert.equal(all.body.pagination.total, 2);

  const missingStore = await request(app)
    .post('/api/v1/clients')
    .send({ fullName: 'Sin tienda', phone: '5566666666' });
  assert.equal(missingStore.status, 400);
  assert.equal(missingStore.body.error.code, 'VALIDATION_ERROR');
});
