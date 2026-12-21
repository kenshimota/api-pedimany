import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { PaymentExceedsBalanceError } from '../src/billing/rendered-service.repository';
import { buildActor } from './helpers/clientTestApp';
import {
  FIXED_NOW,
  PAST_ISSUED_AT,
  createRenderedServiceWorld,
} from './helpers/renderedServiceWorld';

test('partial payments move status to partial and then paid transactionally', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();
  const created = await request(app).post('/api/v1/rendered-services').send({
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    issuedAt: PAST_ISSUED_AT.toISOString(),
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.paymentStatus, 'unpaid');

  const first = await request(app).post('/api/v1/rendered-services/1/payments').send({
    amount_cents: 4000,
    payment_method_id: 1,
    paid_at: '2026-12-20T04:00:00-06:00',
  });
  assert.equal(first.status, 201);
  assert.equal(first.headers['cache-control'], 'no-store');
  assert.equal(first.body.data.payment.id, 1);
  assert.equal(first.body.data.payment.renderedServiceId, 1);
  assert.equal(first.body.data.payment.amountCents, 4000);
  assert.equal(first.body.data.payment.paymentMethodId, 1);
  assert.equal(first.body.data.payment.paymentMethod, 'cash');
  assert.equal(first.body.data.payment.paidAt, '2026-12-20T10:00:00.000Z');
  assert.equal(first.body.data.renderedService.paidAmountCents, 4000);
  assert.equal(first.body.data.renderedService.paymentStatusId, 2);
  assert.equal(first.body.data.renderedService.paymentStatus, 'partial');
  assert.equal(first.body.data.renderedService.payments.length, 1);

  const second = await request(app)
    .post('/api/v1/rendered-services/1/payments')
    .send({ amountCents: 6000, paymentMethodId: 2 });
  assert.equal(second.status, 201);
  assert.equal(second.body.data.payment.id, 2);
  assert.equal(second.body.data.payment.paymentMethod, 'card');
  assert.equal(second.body.data.payment.paidAt, FIXED_NOW.toISOString());
  assert.equal(second.body.data.renderedService.paidAmountCents, 10000);
  assert.equal(second.body.data.renderedService.paymentStatusId, 3);
  assert.equal(second.body.data.renderedService.paymentStatus, 'paid');
  assert.deepEqual(
    second.body.data.renderedService.payments.map((payment: { id: number }) => payment.id),
    [1, 2],
  );

  const detail = await request(app).get('/api/v1/rendered-services/1');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.paymentStatus, 'paid');
  assert.deepEqual(
    detail.body.data.payments.map((payment: { id: number }) => payment.id),
    [1, 2],
  );

  const payments = await request(app).get('/api/v1/rendered-services/1/payments');
  assert.equal(payments.status, 200);
  assert.equal(payments.headers['cache-control'], 'no-store');
  assert.deepEqual(
    payments.body.data.map((payment: { id: number }) => payment.id),
    [1, 2],
  );
  assert.deepEqual(payments.body.pagination, { page: 1, pageSize: 20, total: 2, totalPages: 1 });

  const secondPage = await request(app)
    .get('/api/v1/rendered-services/1/payments')
    .query({ page: '2', pageSize: '1' });
  assert.deepEqual(
    secondPage.body.data.map((payment: { id: number }) => payment.id),
    [2],
  );
  assert.deepEqual(secondPage.body.pagination, { page: 2, pageSize: 1, total: 2, totalPages: 2 });
});

test('overpayments are rejected without changing amounts or payment history', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();
  world.renderedServiceRepository.seedRenderedService({
    id: 1,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    priceCents: 5000,
    payments: [
      {
        id: 1,
        amountCents: 2000,
        paymentMethodId: 1,
        paidAt: new Date('2026-12-19T10:00:00.000Z'),
      },
    ],
  });

  const overpay = await request(app)
    .post('/api/v1/rendered-services/1/payments')
    .send({ amountCents: 4000, paymentMethodId: 1 });
  assert.equal(overpay.status, 409);
  assert.equal(overpay.body.error.code, 'PAYMENT_EXCEEDS_BALANCE');

  const unchanged = await request(app).get('/api/v1/rendered-services/1');
  assert.equal(unchanged.body.data.paidAmountCents, 2000);
  assert.equal(unchanged.body.data.paymentStatus, 'partial');
  assert.equal(unchanged.body.data.payments.length, 1);

  await assert.rejects(
    () =>
      world.renderedServiceRepository.registerPayment(1, {
        amountCents: 4000,
        paymentMethodId: 1,
        paidAt: FIXED_NOW,
        statusIds: { unpaid: 1, partial: 2, paid: 3 },
      }),
    PaymentExceedsBalanceError,
  );
  assert.equal(world.renderedServiceRepository.records.get(1)?.paidAmountCents, 2000);
  assert.equal(world.renderedServiceRepository.payments.length, 1);

  const exact = await request(app)
    .post('/api/v1/rendered-services/1/payments')
    .send({ amountCents: 3000, paymentMethodId: 1 });
  assert.equal(exact.status, 201);
  assert.equal(exact.body.data.renderedService.paidAmountCents, 5000);
  assert.equal(exact.body.data.renderedService.paymentStatus, 'paid');
  assert.equal(exact.body.data.renderedService.payments.length, 2);

  const afterPaid = await request(app)
    .post('/api/v1/rendered-services/1/payments')
    .send({ amountCents: 1, paymentMethodId: 1 });
  assert.equal(afterPaid.status, 409);
  assert.equal(afterPaid.body.error.code, 'PAYMENT_EXCEEDS_BALANCE');
});

test('payments enforce role, store scope and immutability', async () => {
  const world = createRenderedServiceWorld();
  const adminApp = world.buildApp();
  const created = await request(adminApp).post('/api/v1/rendered-services').send({
    storeId: 1,
    clientId: 1,
    serviceId: 1,
  });
  assert.equal(created.status, 201);

  const client = buildActor({ id: 30, roles: ['client'], storeId: null, clientIds: [1] });
  const clientApp = world.buildApp(client);
  assert.equal((await request(clientApp).get('/api/v1/rendered-services/1')).status, 200);
  assert.equal((await request(clientApp).get('/api/v1/rendered-services/1/payments')).status, 200);
  const clientPay = await request(clientApp)
    .post('/api/v1/rendered-services/1/payments')
    .send({ amountCents: 1000, paymentMethodId: 1 });
  assert.equal(clientPay.status, 403);
  assert.equal(clientPay.body.error.code, 'FORBIDDEN');

  const unlinkedClient = world.buildApp(
    buildActor({ id: 31, roles: ['client'], storeId: null, clientIds: [3] }),
  );
  assert.equal((await request(unlinkedClient).get('/api/v1/rendered-services/1')).status, 404);
  assert.equal(
    (await request(unlinkedClient).get('/api/v1/rendered-services/1/payments')).status,
    404,
  );
  assert.equal(
    (
      await request(unlinkedClient)
        .post('/api/v1/rendered-services/1/payments')
        .send({ amountCents: 1000, paymentMethodId: 1 })
    ).status,
    403,
  );

  const manicurist = world.buildApp(buildActor({ id: 10, roles: ['manicurist'], storeId: 1 }));
  const paid = await request(manicurist)
    .post('/api/v1/rendered-services/1/payments')
    .send({ amountCents: 1000, paymentMethodId: 1 });
  assert.equal(paid.status, 201);

  const otherStoreManicurist = world.buildApp(
    buildActor({ id: 20, roles: ['manicurist'], storeId: 2 }),
  );
  assert.equal(
    (
      await request(otherStoreManicurist)
        .post('/api/v1/rendered-services/1/payments')
        .send({ amountCents: 1000, paymentMethodId: 1 })
    ).status,
    404,
  );
  assert.equal(
    (await request(otherStoreManicurist).get('/api/v1/rendered-services/1')).status,
    404,
  );
  assert.equal(
    (await request(otherStoreManicurist).get('/api/v1/rendered-services/1/payments')).status,
    404,
  );

  assert.equal(
    (
      await request(adminApp)
        .post('/api/v1/rendered-services/999/payments')
        .send({ amountCents: 1000, paymentMethodId: 1 })
    ).status,
    404,
  );

  for (const method of ['patch', 'put', 'delete'] as const) {
    const paymentResponse = await request(adminApp)[method](
      '/api/v1/rendered-services/1/payments/1',
    );
    assert.equal(paymentResponse.status, 404);
    const serviceResponse = await request(adminApp)[method]('/api/v1/rendered-services/1');
    assert.equal(serviceResponse.status, 404);
  }

  const payments = await request(adminApp).get('/api/v1/rendered-services/1/payments');
  assert.equal(payments.body.data.length, 1);
  assert.equal(payments.body.data[0].amountCents, 1000);
});
