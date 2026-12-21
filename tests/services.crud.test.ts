import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createCatalogTestApp } from './helpers/catalogTestApp';
import { buildActor } from './helpers/clientTestApp';
import { InMemoryServiceCategoryRepository } from './helpers/fakeServiceCategoryRepository';
import { InMemoryServiceRepository } from './helpers/fakeServiceRepository';

/**
 * Builds a catalog test app with fresh fake repositories.
 *
 * @param actor - Optional actor; null tests fail-closed authentication.
 * @returns Test app and fake repositories.
 */
function setup(actor = buildActor()) {
  const categoryRepository = new InMemoryServiceCategoryRepository();
  const serviceRepository = new InMemoryServiceRepository();
  const app = createCatalogTestApp({ categoryRepository, serviceRepository }, actor);
  return { app, categoryRepository, serviceRepository };
}

test('services routes fail closed without authentication middleware', async () => {
  const failClosedApp = createCatalogTestApp(
    {
      categoryRepository: new InMemoryServiceCategoryRepository(),
      serviceRepository: new InMemoryServiceRepository(),
    },
    null,
  );

  const list = await request(failClosedApp).get('/api/v1/services');
  assert.equal(list.status, 401);
  assert.equal(list.body.error.code, 'UNAUTHORIZED');
  assert.equal(list.headers['cache-control'], 'no-store');

  const create = await request(failClosedApp).post('/api/v1/services').send({
    storeId: 1,
    categoryId: 1,
    name: 'Manicura',
    priceCents: 10000,
    durationMinutes: 45,
  });
  assert.equal(create.status, 401);
});

test('admins create, list, update and logically delete services', async () => {
  const { app, serviceRepository } = setup();
  const created = await request(app).post('/api/v1/services').send({
    store_id: 1,
    category_id: 1,
    name: '  Manicura   tradicional ',
    description: '  esmalte clásico  ',
    price_cents: 15000,
    duration_minutes: 45,
  });

  assert.equal(created.status, 201);
  assert.equal(created.headers['cache-control'], 'no-store');
  assert.deepEqual(created.body.data, {
    id: 1,
    storeId: 1,
    categoryId: 1,
    name: 'Manicura tradicional',
    description: 'esmalte clásico',
    priceCents: 15000,
    durationMinutes: 45,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });

  serviceRepository.seedService({
    id: 2,
    storeId: 1,
    categoryId: 1,
    name: 'Pedicura',
    priceCents: 20000,
    durationMinutes: 60,
    active: false,
  });

  const activeList = await request(app).get('/api/v1/services');
  assert.equal(activeList.status, 200);
  assert.equal(activeList.body.pagination.total, 1);
  assert.equal(activeList.body.data[0].name, 'Manicura tradicional');

  const inactiveList = await request(app).get('/api/v1/services').query({ active: 'false' });
  assert.equal(inactiveList.body.pagination.total, 1);
  assert.equal(inactiveList.body.data[0].name, 'Pedicura');

  const updated = await request(app).patch('/api/v1/services/1').send({
    name: 'Manicura clásica',
    description: null,
    price_cents: 0,
    duration_minutes: 1,
    category_id: 2,
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.name, 'Manicura clásica');
  assert.equal(updated.body.data.description, null);
  assert.equal(updated.body.data.priceCents, 0);
  assert.equal(updated.body.data.durationMinutes, 1);
  assert.equal(updated.body.data.categoryId, 2);

  const deleted = await request(app).delete('/api/v1/services/1');
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.data.active, false);
  assert.equal(serviceRepository.records.size, 2);
  assert.equal((await request(app).delete('/api/v1/services/999')).status, 404);
});

test('services list filters by store, category, search, active and pagination', async () => {
  const { app, serviceRepository } = setup();
  serviceRepository.seedService({
    id: 1,
    storeId: 1,
    categoryId: 1,
    name: 'Manicura tradicional',
    priceCents: 10000,
    durationMinutes: 40,
  });
  serviceRepository.seedService({
    id: 2,
    storeId: 1,
    categoryId: 2,
    name: 'Semipermanente',
    description: 'esmalte en gel',
    priceCents: 18000,
    durationMinutes: 60,
  });
  serviceRepository.seedService({
    id: 3,
    storeId: 2,
    categoryId: 1,
    name: 'Pedicura',
    priceCents: 20000,
    durationMinutes: 60,
  });
  serviceRepository.seedService({
    id: 4,
    storeId: 2,
    categoryId: 1,
    name: 'Manicura spa',
    priceCents: 25000,
    durationMinutes: 70,
    active: false,
  });

  const allActive = await request(app).get('/api/v1/services');
  assert.equal(allActive.status, 200);
  assert.equal(allActive.body.pagination.total, 3);

  const byStore = await request(app).get('/api/v1/services').query({ store_id: 2 });
  assert.equal(byStore.body.pagination.total, 1);
  assert.equal(byStore.body.data[0].id, 3);

  const byCategory = await request(app).get('/api/v1/services').query({ categoryId: 2 });
  assert.equal(byCategory.body.pagination.total, 1);
  assert.equal(byCategory.body.data[0].name, 'Semipermanente');

  const bySearch = await request(app).get('/api/v1/services').query({ q: 'gel' });
  assert.equal(bySearch.body.pagination.total, 1);
  assert.equal(bySearch.body.data[0].id, 2);

  const page = await request(app).get('/api/v1/services').query({ page: 2, pageSize: 2 });
  assert.equal(page.status, 200);
  assert.equal(page.body.data.length, 1);
  assert.deepEqual(page.body.pagination, { page: 2, pageSize: 2, total: 3, totalPages: 2 });
});

test('service validation enforces types, bounds, aliases and unknown keys', async () => {
  const { app } = setup();
  const base = {
    storeId: 1,
    categoryId: 1,
    name: 'Manicura',
    priceCents: 10000,
    durationMinutes: 45,
  };

  for (const payload of [
    { ...base, name: '' },
    { ...base, name: 'x'.repeat(151) },
    { ...base, categoryId: 0 },
    { ...base, priceCents: -1 },
    { ...base, priceCents: 1.5 },
    { ...base, priceCents: '100' },
    { ...base, durationMinutes: 0 },
    { ...base, durationMinutes: '45' },
    { ...base, active: false },
    { ...base, extra: true },
    { ...base, description: 'x'.repeat(1001) },
  ]) {
    const response = await request(app).post('/api/v1/services').send(payload);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    assert.equal(response.body.error.stack, undefined);
  }

  const created = await request(app).post('/api/v1/services').send(base);
  assert.equal(created.status, 201);

  const sameStore = await request(app).patch('/api/v1/services/1').send({ storeId: 1 });
  assert.equal(sameStore.status, 200);

  const changeStore = await request(app).patch('/api/v1/services/1').send({ storeId: 2 });
  assert.equal(changeStore.status, 400);
  assert.equal(changeStore.body.error.code, 'VALIDATION_ERROR');

  assert.equal((await request(app).patch('/api/v1/services/1').send({})).status, 400);
  assert.equal(
    (await request(app).patch('/api/v1/services/1').send({ active: 'false' })).status,
    400,
  );
  assert.equal((await request(app).get('/api/v1/services/abc')).status, 400);
  assert.equal((await request(app).get('/api/v1/services/999')).status, 404);
  assert.equal((await request(app).get('/api/v1/services').query({ unexpected: '1' })).status, 400);
});

test('duplicate service names and invalid foreign keys map to safe 409/400 errors', async () => {
  const { app } = setup();
  const payload = {
    storeId: 1,
    categoryId: 1,
    name: 'Manicura',
    priceCents: 10000,
    durationMinutes: 45,
  };

  assert.equal((await request(app).post('/api/v1/services').send(payload)).status, 201);

  const duplicate = await request(app).post('/api/v1/services').send(payload);
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error.code, 'SERVICE_NAME_DUPLICATE');

  const otherStore = await request(app)
    .post('/api/v1/services')
    .send({ ...payload, storeId: 2 });
  assert.equal(otherStore.status, 201);

  const invalidStore = await request(app)
    .post('/api/v1/services')
    .send({ ...payload, storeId: 999, name: 'Otra' });
  assert.equal(invalidStore.status, 400);
  assert.equal(invalidStore.body.error.code, 'INVALID_STORE');

  const invalidCategory = await request(app)
    .post('/api/v1/services')
    .send({ ...payload, categoryId: 999, name: 'Otra más' });
  assert.equal(invalidCategory.status, 400);
  assert.equal(invalidCategory.body.error.code, 'INVALID_CATEGORY');
  assert.equal(invalidCategory.body.error.stack, undefined);
});
