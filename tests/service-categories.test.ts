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

test('service-categories routes fail closed without authentication middleware', async () => {
  const failClosedApp = createCatalogTestApp(
    {
      categoryRepository: new InMemoryServiceCategoryRepository(),
      serviceRepository: new InMemoryServiceRepository(),
    },
    null,
  );

  const list = await request(failClosedApp).get('/api/v1/service-categories');
  assert.equal(list.status, 401);
  assert.equal(list.body.error.code, 'UNAUTHORIZED');
  assert.equal(list.headers['cache-control'], 'no-store');

  const create = await request(failClosedApp)
    .post('/api/v1/service-categories')
    .send({ name: 'Manicura' });
  assert.equal(create.status, 401);
});

test('admins create, list, update and logically delete service categories', async () => {
  const { app, categoryRepository } = setup();
  const created = await request(app)
    .post('/api/v1/service-categories')
    .send({ name: '  Manicura   tradicional ' });

  assert.equal(created.status, 201);
  assert.equal(created.headers['cache-control'], 'no-store');
  assert.deepEqual(created.body.data, {
    id: 1,
    name: 'Manicura tradicional',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });

  const duplicate = await request(app)
    .post('/api/v1/service-categories')
    .send({ name: 'Manicura tradicional' });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error.code, 'SERVICE_CATEGORY_NAME_DUPLICATE');

  categoryRepository.seedCategory({ name: 'Pedicura' });
  const second = await request(app).patch('/api/v1/service-categories/2').send({ active: false });
  assert.equal(second.status, 200);
  assert.equal(second.body.data.active, false);

  const activeList = await request(app).get('/api/v1/service-categories');
  assert.equal(activeList.status, 200);
  assert.equal(activeList.body.pagination.total, 1);
  assert.equal(activeList.body.data[0].name, 'Manicura tradicional');

  const inactiveList = await request(app)
    .get('/api/v1/service-categories')
    .query({ active: 'false' });
  assert.equal(inactiveList.body.pagination.total, 1);
  assert.equal(inactiveList.body.data[0].name, 'Pedicura');

  const search = await request(app).get('/api/v1/service-categories').query({ q: 'mani' });
  assert.equal(search.body.pagination.total, 1);

  const detail = await request(app).get('/api/v1/service-categories/2');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.active, false);

  const updated = await request(app)
    .patch('/api/v1/service-categories/1')
    .send({ name: 'Manicura clásica' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.name, 'Manicura clásica');

  const renamedDuplicate = await request(app)
    .patch('/api/v1/service-categories/1')
    .send({ name: 'Pedicura' });
  assert.equal(renamedDuplicate.status, 409);

  const deleted = await request(app).delete('/api/v1/service-categories/1');
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.data.active, false);
  assert.equal(categoryRepository.records.size, 2);
  assert.equal((await request(app).delete('/api/v1/service-categories/999')).status, 404);
});

test('category validation rejects invalid bodies, ids and unknown filters', async () => {
  const { app, categoryRepository } = setup();
  categoryRepository.seedCategory({ id: 1, name: 'Manicura' });

  for (const payload of [
    {},
    { name: '' },
    { name: 'x'.repeat(101) },
    { name: 'Manicura', active: false },
    { name: 'Manicura', extra: true },
  ]) {
    const response = await request(app).post('/api/v1/service-categories').send(payload);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    assert.equal(response.body.error.stack, undefined);
  }

  assert.equal((await request(app).patch('/api/v1/service-categories/1').send({})).status, 400);
  assert.equal(
    (await request(app).patch('/api/v1/service-categories/1').send({ active: 'false' })).status,
    400,
  );
  assert.equal((await request(app).get('/api/v1/service-categories/abc')).status, 400);
  assert.equal((await request(app).get('/api/v1/service-categories/999')).status, 404);
  assert.equal(
    (await request(app).get('/api/v1/service-categories').query({ storeId: '1' })).status,
    400,
  );
});

test('categories are shared: clients read active only and staff cannot write', async () => {
  const categoryRepository = new InMemoryServiceCategoryRepository();
  categoryRepository.seedCategory({ id: 1, name: 'Manicura tradicional' });
  categoryRepository.seedCategory({ id: 2, name: 'Pedicura', active: false });
  const serviceRepository = new InMemoryServiceRepository();

  const clientApp = createCatalogTestApp(
    { categoryRepository, serviceRepository },
    buildActor({ id: 20, roles: ['client'], storeId: null, clientIds: [1] }),
  );

  const list = await request(clientApp).get('/api/v1/service-categories');
  assert.equal(list.status, 200);
  assert.deepEqual(
    list.body.data.map((item: { id: number }) => item.id),
    [1],
  );
  assert.equal(
    (await request(clientApp).get('/api/v1/service-categories').query({ active: 'false' })).status,
    403,
  );
  assert.equal((await request(clientApp).get('/api/v1/service-categories/2')).status, 404);
  assert.equal((await request(clientApp).get('/api/v1/service-categories/1')).status, 200);
  assert.equal(
    (await request(clientApp).post('/api/v1/service-categories').send({ name: 'Nueva' })).status,
    403,
  );
  assert.equal(
    (await request(clientApp).patch('/api/v1/service-categories/1').send({ name: 'X' })).status,
    403,
  );
  assert.equal((await request(clientApp).delete('/api/v1/service-categories/1')).status, 403);

  const manicuristApp = createCatalogTestApp(
    { categoryRepository, serviceRepository },
    buildActor({ id: 10, roles: ['manicurist'], storeId: 1 }),
  );
  const staffInactive = await request(manicuristApp)
    .get('/api/v1/service-categories')
    .query({ active: 'false' });
  assert.equal(staffInactive.status, 200);
  assert.equal(staffInactive.body.pagination.total, 1);
  assert.equal((await request(manicuristApp).get('/api/v1/service-categories/2')).status, 200);
  assert.equal(
    (await request(manicuristApp).post('/api/v1/service-categories').send({ name: 'Nueva' }))
      .status,
    403,
  );
  assert.equal((await request(manicuristApp).delete('/api/v1/service-categories/1')).status, 403);

  const unknownRoleApp = createCatalogTestApp(
    { categoryRepository, serviceRepository },
    buildActor({ roles: [] }),
  );
  assert.equal((await request(unknownRoleApp).get('/api/v1/service-categories')).status, 403);
});
