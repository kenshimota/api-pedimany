import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor } from './helpers/clientTestApp';
import { createRenderedServiceWorld } from './helpers/renderedServiceWorld';

test('payment catalogs fail closed without authentication', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp(null);

  for (const path of ['/api/v1/payment-statuses', '/api/v1/payment-methods']) {
    const response = await request(app).get(path);
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, 'UNAUTHORIZED');
    assert.equal(response.headers['cache-control'], 'no-store');
  }
});

test('authenticated actors can read payment statuses and methods', async () => {
  const world = createRenderedServiceWorld();
  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const app = world.buildApp(client);

  const statuses = await request(app).get('/api/v1/payment-statuses');
  assert.equal(statuses.status, 200);
  assert.equal(statuses.headers['cache-control'], 'no-store');
  assert.deepEqual(
    statuses.body.data.map((status: { id: number; name: string }) => [status.id, status.name]),
    [
      [1, 'unpaid'],
      [2, 'partial'],
      [3, 'paid'],
    ],
  );

  const methods = await request(app).get('/api/v1/payment-methods');
  assert.equal(methods.status, 200);
  assert.equal(methods.headers['cache-control'], 'no-store');
  assert.deepEqual(
    methods.body.data.map((method: { id: number; name: string }) => [method.id, method.name]),
    [
      [1, 'cash'],
      [2, 'card'],
      [3, 'transfer'],
    ],
  );
});

test('actors without billing roles receive 403 from payment catalogs', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp(buildActor({ roles: ['other'] }));

  for (const path of ['/api/v1/payment-statuses', '/api/v1/payment-methods']) {
    const response = await request(app).get(path);
    assert.equal(response.status, 403);
    assert.equal(response.body.error.code, 'FORBIDDEN');
  }
});
