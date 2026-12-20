import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor, createClientTestApp } from './helpers/clientTestApp';
import { InMemoryClientRepository } from './helpers/fakeClientRepository';

test('client-only actors cannot read or modify internal notes while staff can', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({
    id: 1,
    storeId: 1,
    fullName: 'Ana',
    phone: '5511111111',
    notes: 'internal note',
  });
  const client = buildActor({ id: 20, roles: ['client'], storeId: null, clientIds: [1] });
  const clientApp = createClientTestApp(repository, client);

  const detail = await request(clientApp).get('/api/v1/clients/1');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.notes, null);

  const list = await request(clientApp).get('/api/v1/clients');
  assert.equal(list.status, 200);
  assert.equal(list.body.data[0].notes, null);

  const blockedUpdate = await request(clientApp)
    .patch('/api/v1/clients/1')
    .send({ notes: 'hacked' });
  assert.equal(blockedUpdate.status, 403);
  assert.equal(blockedUpdate.body.error.code, 'FORBIDDEN');
  assert.equal(repository.records.get(1)?.notes, 'internal note');

  const blockedClear = await request(clientApp).patch('/api/v1/clients/1').send({ notes: null });
  assert.equal(blockedClear.status, 403);
  assert.equal(repository.records.get(1)?.notes, 'internal note');

  const contactUpdate = await request(clientApp)
    .patch('/api/v1/clients/1')
    .send({ fullName: 'Ana Ruiz' });
  assert.equal(contactUpdate.status, 200);
  assert.equal(contactUpdate.body.data.fullName, 'Ana Ruiz');
  assert.equal(contactUpdate.body.data.notes, null);
  assert.equal(repository.records.get(1)?.notes, 'internal note');

  const staff = buildActor({ id: 30, roles: ['admin', 'manicurist'], storeId: 1 });
  const staffApp = createClientTestApp(repository, staff);
  const staffDetail = await request(staffApp).get('/api/v1/clients/1');
  assert.equal(staffDetail.status, 200);
  assert.equal(staffDetail.body.data.notes, 'internal note');

  const staffUpdate = await request(staffApp)
    .patch('/api/v1/clients/1')
    .send({ notes: 'updated internal' });
  assert.equal(staffUpdate.status, 200);
  assert.equal(staffUpdate.body.data.notes, 'updated internal');
  assert.equal(repository.records.get(1)?.notes, 'updated internal');
});

test('combined client+manicurist actors only access notes for their own store', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({
    id: 1,
    storeId: 1,
    fullName: 'Ana',
    phone: '5511111111',
    notes: 'store one note',
  });
  repository.seedClient({
    id: 2,
    storeId: 2,
    fullName: 'Luz',
    phone: '5522222222',
    notes: 'store two note',
  });
  const actor = buildActor({
    id: 40,
    roles: ['client', 'manicurist'],
    storeId: 2,
    clientIds: [1],
  });
  const app = createClientTestApp(repository, actor);

  const list = await request(app).get('/api/v1/clients');
  assert.equal(list.status, 200);
  const linkedItem = list.body.data.find((item: { id: number }) => item.id === 1);
  const storeItem = list.body.data.find((item: { id: number }) => item.id === 2);
  assert.equal(linkedItem.notes, null);
  assert.equal(storeItem.notes, 'store two note');

  const linkedDetail = await request(app).get('/api/v1/clients/1');
  assert.equal(linkedDetail.status, 200);
  assert.equal(linkedDetail.body.data.notes, null);

  const storeDetail = await request(app).get('/api/v1/clients/2');
  assert.equal(storeDetail.status, 200);
  assert.equal(storeDetail.body.data.notes, 'store two note');

  const blockedUpdate = await request(app).patch('/api/v1/clients/1').send({ notes: 'hacked' });
  assert.equal(blockedUpdate.status, 403);
  assert.equal(repository.records.get(1)?.notes, 'store one note');

  const linkedContactUpdate = await request(app)
    .patch('/api/v1/clients/1')
    .send({ fullName: 'Ana Vinculada' });
  assert.equal(linkedContactUpdate.status, 200);
  assert.equal(linkedContactUpdate.body.data.notes, null);
  assert.equal(repository.records.get(1)?.notes, 'store one note');

  const storeUpdate = await request(app)
    .patch('/api/v1/clients/2')
    .send({ notes: 'updated store two' });
  assert.equal(storeUpdate.status, 200);
  assert.equal(storeUpdate.body.data.notes, 'updated store two');
  assert.equal(repository.records.get(2)?.notes, 'updated store two');
});

test('client+manicurist actors without a store cannot read or modify notes', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({
    id: 1,
    storeId: 1,
    fullName: 'Ana',
    phone: '5511111111',
    notes: 'internal note',
  });
  const actor = buildActor({
    id: 41,
    roles: ['client', 'manicurist'],
    storeId: null,
    clientIds: [1],
  });
  const app = createClientTestApp(repository, actor);

  const list = await request(app).get('/api/v1/clients');
  assert.equal(list.status, 200);
  assert.equal(list.body.data[0].notes, null);

  const detail = await request(app).get('/api/v1/clients/1');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.notes, null);

  const blockedUpdate = await request(app).patch('/api/v1/clients/1').send({ notes: 'hacked' });
  assert.equal(blockedUpdate.status, 403);
  assert.equal(repository.records.get(1)?.notes, 'internal note');
});

test('admins keep global access to internal notes across stores', async () => {
  const repository = new InMemoryClientRepository();
  repository.seedClient({
    id: 1,
    storeId: 1,
    fullName: 'Ana',
    phone: '5511111111',
    notes: 'store one note',
  });
  repository.seedClient({
    id: 2,
    storeId: 2,
    fullName: 'Luz',
    phone: '5522222222',
    notes: 'store two note',
  });
  const adminApp = createClientTestApp(
    repository,
    buildActor({ id: 50, roles: ['admin'], storeId: null }),
  );

  const firstDetail = await request(adminApp).get('/api/v1/clients/1');
  assert.equal(firstDetail.status, 200);
  assert.equal(firstDetail.body.data.notes, 'store one note');

  const secondDetail = await request(adminApp).get('/api/v1/clients/2');
  assert.equal(secondDetail.status, 200);
  assert.equal(secondDetail.body.data.notes, 'store two note');

  const update = await request(adminApp)
    .patch('/api/v1/clients/2')
    .send({ notes: 'admin updated' });
  assert.equal(update.status, 200);
  assert.equal(update.body.data.notes, 'admin updated');
  assert.equal(repository.records.get(2)?.notes, 'admin updated');
});
