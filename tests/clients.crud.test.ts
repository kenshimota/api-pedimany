import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { InvalidClientStoreError } from '../src/clients/client.repository';
import { InMemoryClientRepository } from './helpers/fakeClientRepository';
import { buildActor, createClientTestApp } from './helpers/clientTestApp';

test('clients routes fail closed when no authentication middleware is configured', async () => {
  const repository = new InMemoryClientRepository();
  const app = createClientTestApp(repository, null);

  const list = await request(app).get('/api/v1/clients');
  assert.equal(list.status, 401);
  assert.equal(list.body.error.code, 'UNAUTHORIZED');
  assert.equal(list.headers['cache-control'], 'no-store');

  const create = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Ana', phone: '5512345678' });
  assert.equal(create.status, 401);
});

test('POST /clients creates a normalized client and hides internal fields', async () => {
  const repository = new InMemoryClientRepository();
  const app = createClientTestApp(repository);
  const response = await request(app).post('/api/v1/clients').send({
    storeId: 1,
    fullName: '  Ana   Pérez ',
    phone: '+52 (55) 1234-5678',
    email: 'ANA@EXAMPLE.COM',
    notes: '  prefers mornings  ',
  });

  assert.equal(response.status, 201);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.deepEqual(response.body.data, {
    id: 1,
    storeId: 1,
    fullName: 'Ana Pérez',
    phone: '+525512345678',
    email: 'ana@example.com',
    notes: 'prefers mornings',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    userLinks: [],
  });
  assert.deepEqual(Object.keys(response.body.data).sort(), [
    'active',
    'createdAt',
    'email',
    'fullName',
    'id',
    'notes',
    'phone',
    'storeId',
    'updatedAt',
    'userLinks',
  ]);
});

test('GET /clients/:id exposes linked user references without credentials', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({ storeId: 1, fullName: 'Ana', phone: '5512345678' });
  repository.seedLink(1, 7);
  const app = createClientTestApp(repository);

  const response = await request(app).get('/api/v1/clients/1');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.userLinks, [{ id: 1, userId: 7 }]);
});

test('POST /clients rejects duplicate phone or email in the same store with 409', async () => {
  const repository = new InMemoryClientRepository();
  const app = createClientTestApp(repository);

  const first = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Ana', phone: '5512345678', email: 'ana@example.com' });
  assert.equal(first.status, 201);

  const duplicatePhone = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Otra', phone: '55 1234 5678' });
  assert.equal(duplicatePhone.status, 409);
  assert.equal(duplicatePhone.body.error.code, 'CLIENT_PHONE_DUPLICATE');
  assert.match(duplicatePhone.body.error.message, /phone already exists/);

  const duplicateEmail = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Otra', phone: '5599999999', email: 'ANA@example.com' });
  assert.equal(duplicateEmail.status, 409);
  assert.equal(duplicateEmail.body.error.code, 'CLIENT_EMAIL_DUPLICATE');
  assert.match(duplicateEmail.body.error.message, /email already exists/);
});

test('the same contact may exist in different stores and null emails may repeat', async () => {
  const repository = new InMemoryClientRepository();
  const app = createClientTestApp(repository);

  const storeOne = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Ana', phone: '5512345678', email: 'ana@example.com' });
  const storeTwo = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 2, fullName: 'Ana', phone: '5512345678', email: 'ana@example.com' });
  const noEmailOne = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Luz', phone: '5511111111' });
  const noEmailTwo = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Sol', phone: '5522222222', email: '' });

  assert.equal(storeOne.status, 201);
  assert.equal(storeTwo.status, 201);
  assert.equal(noEmailOne.status, 201);
  assert.equal(noEmailTwo.status, 201);
  assert.equal(noEmailOne.body.data.email, null);
  assert.equal(noEmailTwo.body.data.email, null);
});

test('POST /clients returns 400 for missing or invalid fields and unknown keys', async () => {
  const repository = new InMemoryClientRepository();
  const app = createClientTestApp(repository);

  for (const payload of [
    { storeId: 1, phone: '5512345678' },
    { storeId: 1, fullName: 'Ana', phone: 'abc' },
    { storeId: 1, fullName: 'Ana', phone: '5512345678', email: 'bad-email' },
    { fullName: 'Ana', phone: '5512345678' },
    { storeId: 1, fullName: 'Ana', phone: '5512345678', active: false },
  ]) {
    const response = await request(app).post('/api/v1/clients').send(payload);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    assert.equal(response.body.error.stack, undefined);
  }
});

test('POST /clients maps a missing store foreign key to 400', async () => {
  const repository = new InMemoryClientRepository();
  repository.create = async () => {
    throw new InvalidClientStoreError();
  };
  const app = createClientTestApp(repository);
  const response = await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 999, fullName: 'Ana', phone: '5512345678' });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'INVALID_STORE');
});

test('GET /clients filters by store, search and pagination', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({ storeId: 1, fullName: 'Ana', phone: '5511111111' });
  repository.seedClient({ storeId: 1, fullName: 'Luis', phone: '5522222222' });
  repository.seedClient({ storeId: 2, fullName: 'Ana María', phone: '5533333333' });
  const app = createClientTestApp(repository);

  const byStore = await request(app).get('/api/v1/clients').query({ storeId: 1 });
  assert.equal(byStore.status, 200);
  assert.equal(byStore.body.pagination.total, 2);
  assert.ok(byStore.body.data.every((item: { storeId: number }) => item.storeId === 1));

  const byName = await request(app).get('/api/v1/clients').query({ search: 'ana' });
  assert.equal(byName.body.pagination.total, 2);

  const byFormattedPhone = await request(app).get('/api/v1/clients').query({ search: '55 2222' });
  assert.equal(byFormattedPhone.body.pagination.total, 1);
  assert.equal(byFormattedPhone.body.data[0].fullName, 'Luis');

  const page = await request(app)
    .get('/api/v1/clients')
    .query({ store_id: 1, page: 2, pageSize: 1 });
  assert.equal(page.status, 200);
  assert.equal(page.body.data.length, 1);
  assert.equal(page.body.data[0].fullName, 'Luis');
  assert.deepEqual(page.body.pagination, { page: 2, pageSize: 1, total: 2, totalPages: 2 });
});

test('PATCH /clients/:id updates contact data and reports duplicate conflicts', async () => {
  const repository = new InMemoryClientRepository();
  const app = createClientTestApp(repository);
  await request(app)
    .post('/api/v1/clients')
    .send({ storeId: 1, fullName: 'Ana', phone: '5512345678', email: 'ana@example.com' });
  repository.seedClient({
    storeId: 1,
    fullName: 'Luz',
    phone: '5599999999',
    email: 'luz@example.com',
  });

  const updated = await request(app).patch('/api/v1/clients/1').send({
    full_name: 'Ana López',
    phone: '55 8888 7777',
    email: '',
    notes: 'updated',
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.fullName, 'Ana López');
  assert.equal(updated.body.data.phone, '5588887777');
  assert.equal(updated.body.data.email, null);
  assert.equal(updated.body.data.notes, 'updated');

  const phoneConflict = await request(app).patch('/api/v1/clients/1').send({ phone: '5599999999' });
  assert.equal(phoneConflict.status, 409);
  assert.equal(phoneConflict.body.error.code, 'CLIENT_PHONE_DUPLICATE');

  const emailConflict = await request(app)
    .patch('/api/v1/clients/1')
    .send({ email: 'luz@example.com' });
  assert.equal(emailConflict.status, 409);
  assert.equal(emailConflict.body.error.code, 'CLIENT_EMAIL_DUPLICATE');

  assert.equal((await request(app).patch('/api/v1/clients/1').send({})).status, 400);
  assert.equal((await request(app).patch('/api/v1/clients/1').send({ active: false })).status, 400);
  assert.equal((await request(app).patch('/api/v1/clients/999').send({ notes: 'x' })).status, 404);
  assert.equal((await request(app).patch('/api/v1/clients/abc').send({ notes: 'x' })).status, 400);
});

test('DELETE /clients/:id performs a logical delete and preserves the record', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({ storeId: 1, fullName: 'Ana', phone: '5512345678' });
  repository.seedLink(1, 9);
  const app = createClientTestApp(repository);

  const deleted = await request(app).delete('/api/v1/clients/1');
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.data.active, false);
  assert.deepEqual(deleted.body.data.userLinks, [{ id: 1, userId: 9 }]);
  assert.equal(repository.records.size, 1);

  const detail = await request(app).get('/api/v1/clients/1');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.active, false);

  const activeList = await request(app).get('/api/v1/clients').query({ active: 'true' });
  assert.equal(activeList.body.pagination.total, 0);
  const inactiveList = await request(app).get('/api/v1/clients').query({ active: 'false' });
  assert.equal(inactiveList.body.pagination.total, 1);
  assert.equal((await request(app).delete('/api/v1/clients/999')).status, 404);
});

test('GET /clients/:id returns 404 for unknown or invalid ids', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({ storeId: 1, fullName: 'Ana', phone: '5512345678' });
  const app = createClientTestApp(repository, buildActor());

  assert.equal((await request(app).get('/api/v1/clients/99')).status, 404);
  assert.equal((await request(app).get('/api/v1/clients/abc')).status, 400);
  assert.equal((await request(app).get('/api/v1/clients/0')).status, 400);
});
