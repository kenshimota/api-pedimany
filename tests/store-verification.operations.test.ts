import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { buildActor } from './helpers/clientTestApp';
import { createAppointmentWorld, FUTURE_START } from './helpers/appointmentWorld';
import { InMemoryPaymentMethodRepository } from './helpers/fakePaymentMethodRepository';
import { InMemoryPaymentStatusRepository } from './helpers/fakePaymentStatusRepository';
import { InMemoryRenderedServiceRepository } from './helpers/fakeRenderedServiceRepository';
import { InMemoryStoreVerificationRepository } from './helpers/fakeStoreVerificationRepository';

test('unverified stores receive appointment requests and staff appointments normally', async () => {
  const world = createAppointmentWorld();
  assert.equal(world.storeRepository.records.get(1)?.verificationStatus, 'unverified');

  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const clientApp = world.buildApp(client);
  const requestBooking = await request(clientApp).post('/api/v1/appointments').send({
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    startsAt: FUTURE_START.toISOString(),
  });
  assert.equal(requestBooking.status, 201);
  assert.equal(requestBooking.body.data.status, 'requested');

  const clientList = await request(clientApp).get('/api/v1/appointments');
  assert.equal(clientList.status, 200);
  assert.equal(clientList.body.pagination.total, 1);

  const admin = buildActor({ id: 50, roles: ['admin'], storeId: null });
  const adminApp = world.buildApp(admin);
  const staffBooking = await request(adminApp)
    .post('/api/v1/appointments')
    .send({
      storeId: 1,
      clientId: 1,
      serviceId: 1,
      manicuristId: 10,
      startsAt: new Date(FUTURE_START.getTime() + 2 * 60 * 60_000).toISOString(),
    });
  assert.equal(staffBooking.status, 201);
  assert.equal(staffBooking.body.data.status, 'approved');
  assert.equal(world.storeRepository.records.get(1)?.verificationStatus, 'unverified');
});

test('marking a store unverified preserves appointments, services, clients and rendered services', async () => {
  const world = createAppointmentWorld();
  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const app = world.buildApp(client);
  const booking = await request(app).post('/api/v1/appointments').send({
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    startsAt: FUTURE_START.toISOString(),
  });
  assert.equal(booking.status, 201);

  const statusRepository = new InMemoryPaymentStatusRepository();
  const methodRepository = new InMemoryPaymentMethodRepository();
  const renderedServiceRepository = new InMemoryRenderedServiceRepository(
    statusRepository,
    methodRepository,
  );
  renderedServiceRepository.seedRenderedService({
    id: 1,
    storeId: 1,
    appointmentId: 1,
    clientId: 1,
    serviceId: 1,
    priceCents: 10000,
    paymentStatus: 'unpaid',
  });

  const verificationRepository = new InMemoryStoreVerificationRepository(world.storeRepository);
  const verified = await verificationRepository.applyVerification({
    storeId: 1,
    verificationStatus: 'verified',
    actorId: 99,
    notes: 'Verificada',
    now: new Date('2026-06-01T10:00:00.000Z'),
  });
  assert.equal(verified?.changed, true);

  const appointmentsBefore = [...world.appointmentRepository.records.values()].map((row) => ({
    id: row.id,
    status: row.status,
    storeId: row.storeId,
  }));
  const servicesBefore = [...world.serviceRepository.records.values()].map((row) => ({
    id: row.id,
    storeId: row.storeId,
    active: row.active,
  }));
  const clientsBefore = [...world.clientRepository.records.values()].map((row) => ({
    id: row.id,
    storeId: row.storeId,
  }));

  const unverified = await verificationRepository.applyVerification({
    storeId: 1,
    verificationStatus: 'unverified',
    actorId: 99,
    notes: 'Revisión de existencia',
    now: new Date('2026-06-02T10:00:00.000Z'),
  });
  assert.equal(unverified?.changed, true);
  assert.equal(unverified?.store.active, true);
  assert.equal(unverified?.store.verificationStatus, 'unverified');
  assert.equal(unverified?.store.verifiedAt, null);
  assert.equal(unverified?.store.verifiedByUserId, null);
  assert.equal(unverified?.store.verificationNotes, 'Revisión de existencia');

  assert.deepEqual(
    [...world.appointmentRepository.records.values()].map((row) => ({
      id: row.id,
      status: row.status,
      storeId: row.storeId,
    })),
    appointmentsBefore,
  );
  assert.deepEqual(
    [...world.serviceRepository.records.values()].map((row) => ({
      id: row.id,
      storeId: row.storeId,
      active: row.active,
    })),
    servicesBefore,
  );
  assert.deepEqual(
    [...world.clientRepository.records.values()].map((row) => ({
      id: row.id,
      storeId: row.storeId,
    })),
    clientsBefore,
  );
  assert.equal(renderedServiceRepository.records.get(1)?.paymentStatus, 'unpaid');
  assert.equal(renderedServiceRepository.records.get(1)?.priceCents, 10000);
  assert.equal(verificationRepository.events.length, 2);

  const newRequest = await request(app)
    .post('/api/v1/appointments')
    .send({
      storeId: 1,
      clientId: 1,
      serviceId: 1,
      manicuristId: 10,
      startsAt: new Date(FUTURE_START.getTime() + 3 * 60 * 60_000).toISOString(),
    });
  assert.equal(newRequest.status, 201);
  assert.equal(world.storeRepository.records.get(1)?.verificationStatus, 'unverified');
});
