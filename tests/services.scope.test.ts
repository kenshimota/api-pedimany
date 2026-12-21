import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createCatalogTestApp } from './helpers/catalogTestApp';
import { buildActor } from './helpers/clientTestApp';
import { InMemoryServiceCategoryRepository } from './helpers/fakeServiceCategoryRepository';
import { InMemoryServiceRepository } from './helpers/fakeServiceRepository';

/**
 * Builds a catalog test app with seeded active and inactive services.
 *
 * @param actor - Actor to attach to requests.
 * @returns Test app and fake service repository.
 */
function setupWithServices(actor: ReturnType<typeof buildActor>) {
  const categoryRepository = new InMemoryServiceCategoryRepository();
  const serviceRepository = new InMemoryServiceRepository();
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
    categoryId: 2,
    name: 'Pedicura',
    priceCents: 20000,
    durationMinutes: 60,
  });
  const app = createCatalogTestApp({ categoryRepository, serviceRepository }, actor);
  return { app, serviceRepository };
}

test('manicurists manage only services from their assigned store', async () => {
  const manicurist = buildActor({ id: 10, roles: ['manicurist'], storeId: 1 });
  const { app, serviceRepository } = setupWithServices(manicurist);

  const defaultStore = await request(app).post('/api/v1/services').send({
    categoryId: 1,
    name: 'Semipermanente',
    priceCents: 18000,
    durationMinutes: 60,
  });
  assert.equal(defaultStore.status, 201);
  assert.equal(defaultStore.body.data.storeId, 1);

  const sameStore = await request(app).post('/api/v1/services').send({
    storeId: 1,
    categoryId: 1,
    name: 'Acrílica',
    priceCents: 25000,
    durationMinutes: 90,
  });
  assert.equal(sameStore.status, 201);

  const otherStore = await request(app).post('/api/v1/services').send({
    storeId: 2,
    categoryId: 1,
    name: 'Ajena',
    priceCents: 10000,
    durationMinutes: 30,
  });
  assert.equal(otherStore.status, 403);
  assert.equal(otherStore.body.error.code, 'FORBIDDEN');

  const list = await request(app).get('/api/v1/services');
  assert.equal(list.status, 200);
  assert.ok(list.body.data.every((item: { storeId: number }) => item.storeId === 1));
  assert.ok(list.body.data.every((item: { active: boolean }) => item.active));

  const inactive = await request(app).get('/api/v1/services').query({ active: 'false' });
  assert.equal(inactive.status, 200);
  assert.equal(inactive.body.pagination.total, 1);
  assert.equal(inactive.body.data[0].id, 2);

  assert.equal((await request(app).get('/api/v1/services').query({ storeId: 2 })).status, 403);
  assert.equal((await request(app).get('/api/v1/services/1')).status, 200);
  assert.equal((await request(app).get('/api/v1/services/2')).status, 200);
  assert.equal((await request(app).get('/api/v1/services/3')).status, 404);
  assert.equal(
    (await request(app).patch('/api/v1/services/3').send({ priceCents: 1 })).status,
    404,
  );
  assert.equal((await request(app).delete('/api/v1/services/3')).status, 404);
  assert.equal(
    (await request(app).patch('/api/v1/services/1').send({ priceCents: 12000 })).status,
    200,
  );
  assert.equal((await request(app).delete('/api/v1/services/1')).status, 200);
  assert.equal(serviceRepository.records.get(1)?.active, false);
});

test('manicurists without a store cannot list or create services', async () => {
  const actor = buildActor({ id: 11, roles: ['manicurist'], storeId: null });
  const { app } = setupWithServices(actor);

  assert.equal((await request(app).get('/api/v1/services')).status, 403);
  assert.equal(
    (
      await request(app).post('/api/v1/services').send({
        categoryId: 1,
        name: 'Sin tienda',
        priceCents: 10000,
        durationMinutes: 30,
      })
    ).status,
    403,
  );
});

test('clients read only active services and cannot write the catalog', async () => {
  const client = buildActor({ id: 20, roles: ['client'], storeId: null, clientIds: [1] });
  const { app } = setupWithServices(client);

  const list = await request(app).get('/api/v1/services');
  assert.equal(list.status, 200);
  assert.deepEqual(
    list.body.data.map((item: { id: number }) => item.id),
    [1, 3],
  );

  const storeFiltered = await request(app).get('/api/v1/services').query({ store_id: 1 });
  assert.equal(storeFiltered.body.pagination.total, 1);
  assert.equal(storeFiltered.body.data[0].id, 1);

  assert.equal((await request(app).get('/api/v1/services').query({ active: 'false' })).status, 403);
  assert.equal((await request(app).get('/api/v1/services/1')).status, 200);
  assert.equal((await request(app).get('/api/v1/services/2')).status, 404);
  assert.equal((await request(app).get('/api/v1/services/3')).status, 200);

  const create = await request(app).post('/api/v1/services').send({
    storeId: 1,
    categoryId: 1,
    name: 'Nueva',
    priceCents: 10000,
    durationMinutes: 30,
  });
  assert.equal(create.status, 403);
  assert.equal(
    (await request(app).patch('/api/v1/services/1').send({ priceCents: 1 })).status,
    403,
  );
  assert.equal((await request(app).delete('/api/v1/services/1')).status, 403);
});

test('admins have global access and actors without catalog roles are rejected', async () => {
  const admin = buildActor({ id: 1, roles: ['admin'], storeId: null });
  const adminApp = setupWithServices(admin).app;

  const allActive = await request(adminApp).get('/api/v1/services');
  assert.equal(allActive.body.pagination.total, 2);

  const allInactive = await request(adminApp).get('/api/v1/services').query({ active: 'false' });
  assert.equal(allInactive.body.pagination.total, 1);

  const storeTwo = await request(adminApp).get('/api/v1/services').query({ storeId: 2 });
  assert.equal(storeTwo.body.pagination.total, 1);
  assert.equal(storeTwo.body.data[0].id, 3);

  const storeThree = await request(adminApp).post('/api/v1/services').send({
    storeId: 1,
    categoryId: 1,
    name: 'Nueva',
    priceCents: 10000,
    durationMinutes: 30,
  });
  assert.equal(storeThree.status, 201);

  const missingStore = await request(adminApp).post('/api/v1/services').send({
    categoryId: 1,
    name: 'Sin tienda',
    priceCents: 10000,
    durationMinutes: 30,
  });
  assert.equal(missingStore.status, 400);
  assert.equal(missingStore.body.error.code, 'VALIDATION_ERROR');

  const unknownRole = createCatalogTestApp(
    {
      categoryRepository: new InMemoryServiceCategoryRepository(),
      serviceRepository: new InMemoryServiceRepository(),
    },
    buildActor({ roles: [] }),
  );
  assert.equal((await request(unknownRole).get('/api/v1/services')).status, 403);
});
