import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createRenderedServiceWorld } from './helpers/renderedServiceWorld';

/**
 * Builds a valid rendered service creation payload for store 1.
 *
 * @param overrides - Fields overriding the default payload.
 * @returns Creation payload.
 */
function validCreatePayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    ...overrides,
  };
}

test('rendered service creation rejects invalid fields, amounts and dates', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();
  const base = validCreatePayload();

  const invalidPayloads: Record<string, unknown>[] = [
    { clientId: 1, serviceId: 1 },
    { storeId: 1, serviceId: 1 },
    { storeId: 1, clientId: 1 },
    { ...base, extra: true },
    { ...base, store_id: 1 },
    { ...base, storeId: 0 },
    { ...base, clientId: '1' },
    { ...base, serviceId: 1.5 },
    { ...base, appointmentId: 0 },
    { ...base, appointmentId: '1' },
    { ...base, priceCents: -1 },
    { ...base, priceCents: 1.5 },
    { ...base, priceCents: '100' },
    { ...base, priceCents: null },
    { ...base, issuedAt: '2026-12-20T12:00:00' },
    { ...base, issuedAt: '2026-12-21T00:00:00Z' },
    { ...base, issuedAt: 'not-a-date' },
    { ...base, issuedAt: null },
    { ...base, notes: 'x'.repeat(5001) },
    { ...base, notes: 123 },
    { ...base, paidAmountCents: -1 },
    { ...base, paidAmountCents: 1.5 },
    { ...base, paidAmountCents: '100' },
    { ...base, paidAmountCents: null },
    { ...base, paidAmountCents: 5000 },
    { ...base, paymentMethodId: 1 },
    { ...base, paidAmountCents: 15000, paymentMethodId: 1 },
    { ...base, paidAmountCents: 5000, paymentMethodId: 999 },
  ];

  for (const payload of invalidPayloads) {
    const response = await request(app).post('/api/v1/rendered-services').send(payload);
    const expectedStatus = payload.paidAmountCents === 15000 ? 409 : 400;
    assert.equal(response.status, expectedStatus);
    assert.ok(response.body.error.code);
    assert.equal(response.body.error.stack, undefined);
  }

  assert.equal(world.renderedServiceRepository.records.size, 0);
  assert.equal(world.renderedServiceRepository.payments.length, 0);
});

test('payment registration rejects invalid amounts, methods and dates', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();
  world.renderedServiceRepository.seedRenderedService({
    id: 1,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    priceCents: 10000,
  });

  const invalidPayloads: Record<string, unknown>[] = [
    { paymentMethodId: 1 },
    { amountCents: 1000 },
    { amountCents: 0, paymentMethodId: 1 },
    { amountCents: -100, paymentMethodId: 1 },
    { amountCents: 1.5, paymentMethodId: 1 },
    { amountCents: '100', paymentMethodId: 1 },
    { amountCents: null, paymentMethodId: 1 },
    { amountCents: 1000, paymentMethodId: 0 },
    { amountCents: 1000, paymentMethodId: '1' },
    { amountCents: 1000, paymentMethodId: 999 },
    { amountCents: 1000, paymentMethodId: 1, paidAt: '2026-12-20T12:00:00' },
    { amountCents: 1000, paymentMethodId: 1, paidAt: '2026-12-21T00:00:00Z' },
    { amountCents: 1000, paymentMethodId: 1, paidAt: null },
    { amountCents: 1000, paymentMethodId: 1, extra: true },
    { amountCents: 1000, amount_cents: 1000, paymentMethodId: 1 },
  ];

  for (const payload of invalidPayloads) {
    const response = await request(app).post('/api/v1/rendered-services/1/payments').send(payload);
    assert.equal(response.status, 400);
    assert.equal(
      response.body.error.code.startsWith('INVALID_') ||
        response.body.error.code === 'VALIDATION_ERROR',
      true,
    );
    assert.equal(response.body.error.stack, undefined);
  }

  assert.equal(world.renderedServiceRepository.payments.length, 0);
  const detail = await request(app).get('/api/v1/rendered-services/1');
  assert.equal(detail.body.data.paidAmountCents, 0);
  assert.equal(detail.body.data.paymentStatus, 'unpaid');
});

test('malformed identifiers in rendered service paths return 400', async () => {
  const world = createRenderedServiceWorld();
  const app = world.buildApp();

  assert.equal((await request(app).get('/api/v1/rendered-services/abc')).status, 400);
  assert.equal((await request(app).get('/api/v1/rendered-services/0')).status, 400);
  assert.equal(
    (
      await request(app).post('/api/v1/rendered-services/abc/payments').send({
        amountCents: 100,
        paymentMethodId: 1,
      })
    ).status,
    400,
  );
});
