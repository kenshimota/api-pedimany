import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createAppointmentWorld, FUTURE_START } from './helpers/appointmentWorld';
import { buildActor } from './helpers/clientTestApp';

test('inactive stores cannot receive new appointments', async () => {
  const world = createAppointmentWorld();
  await world.storeRepository.deactivate(1);
  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const app = world.buildApp(client);

  const response = await request(app).post('/api/v1/appointments').send({
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    startsAt: FUTURE_START.toISOString(),
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'INVALID_STORE');

  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const adminApp = world.buildApp(admin);
  const staffResponse = await request(adminApp).post('/api/v1/appointments').send({
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    startsAt: FUTURE_START.toISOString(),
  });

  assert.equal(staffResponse.status, 400);
  assert.equal(staffResponse.body.error.code, 'INVALID_STORE');

  const linkedClient = buildActor({ id: 31, roles: ['client'], storeId: null, clientIds: [2] });
  const linkedApp = world.buildApp(linkedClient);
  const activeLinked = await request(linkedApp).post('/api/v1/appointments').send({
    storeId: 2,
    clientId: 2,
    serviceId: 2,
    manicuristId: 20,
    startsAt: FUTURE_START.toISOString(),
  });
  assert.equal(activeLinked.status, 201);
});
