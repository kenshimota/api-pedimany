import assert from 'node:assert/strict';
import test from 'node:test';
import { Sequelize } from 'sequelize';
import { defineModels } from '../src/models';

test('billing models map tables, columns, defaults and associations', () => {
  const sequelize = new Sequelize({ dialect: 'postgres' });
  const models = defineModels(sequelize);

  const paymentStatusAttributes = models.PaymentStatus.getAttributes();
  assert.equal(models.PaymentStatus.getTableName(), 'payment_statuses');
  assert.equal(paymentStatusAttributes.name?.type.toString({}), 'VARCHAR(50)');
  assert.equal(paymentStatusAttributes.name?.allowNull, false);
  assert.equal(paymentStatusAttributes.name?.unique, true);

  const paymentMethodAttributes = models.PaymentMethod.getAttributes();
  assert.equal(models.PaymentMethod.getTableName(), 'payment_methods');
  assert.equal(paymentMethodAttributes.name?.type.toString({}), 'VARCHAR(50)');
  assert.equal(paymentMethodAttributes.name?.allowNull, false);
  assert.equal(paymentMethodAttributes.name?.unique, true);

  const renderedAttributes = models.RenderedService.getAttributes();
  assert.equal(models.RenderedService.getTableName(), 'rendered_services');
  assert.equal(renderedAttributes.storeId?.field, 'store_id');
  assert.equal(renderedAttributes.storeId?.allowNull, false);
  assert.equal(renderedAttributes.appointmentId?.field, 'appointment_id');
  assert.equal(renderedAttributes.appointmentId?.allowNull, true);
  assert.equal(renderedAttributes.clientId?.field, 'client_id');
  assert.equal(renderedAttributes.clientId?.allowNull, false);
  assert.equal(renderedAttributes.serviceId?.field, 'service_id');
  assert.equal(renderedAttributes.serviceId?.allowNull, false);
  assert.equal(renderedAttributes.priceCents?.field, 'price_cents');
  assert.equal(renderedAttributes.priceCents?.allowNull, false);
  assert.equal(renderedAttributes.paidAmountCents?.field, 'paid_amount_cents');
  assert.equal(renderedAttributes.paidAmountCents?.allowNull, false);
  assert.equal(renderedAttributes.paidAmountCents?.defaultValue, 0);
  assert.equal(renderedAttributes.paymentStatusId?.field, 'payment_status_id');
  assert.equal(renderedAttributes.paymentStatusId?.allowNull, false);
  assert.equal(renderedAttributes.issuedAt?.field, 'issued_at');
  assert.equal(renderedAttributes.issuedAt?.allowNull, false);
  assert.equal(renderedAttributes.notes?.allowNull, true);

  const paymentAttributes = models.Payment.getAttributes();
  assert.equal(models.Payment.getTableName(), 'payments');
  assert.equal(paymentAttributes.renderedServiceId?.field, 'rendered_service_id');
  assert.equal(paymentAttributes.renderedServiceId?.allowNull, false);
  assert.equal(paymentAttributes.amountCents?.field, 'amount_cents');
  assert.equal(paymentAttributes.amountCents?.allowNull, false);
  assert.equal(paymentAttributes.paymentMethodId?.field, 'payment_method_id');
  assert.equal(paymentAttributes.paymentMethodId?.allowNull, false);
  assert.equal(paymentAttributes.paidAt?.field, 'paid_at');
  assert.equal(paymentAttributes.paidAt?.allowNull, false);

  const rawRendered = renderedAttributes as unknown as Record<
    string,
    { field?: string } | undefined
  >;
  assert.equal(rawRendered.createdAt?.field, 'created_at');
  assert.equal(rawRendered.updatedAt?.field, 'updated_at');

  const built = models.RenderedService.build({
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    priceCents: 10000,
    paymentStatusId: 1,
    issuedAt: new Date('2026-12-20T12:00:00.000Z'),
  });
  assert.equal(built.paidAmountCents, 0);

  assert.ok(models.RenderedService.associations.paymentStatus);
  assert.ok(models.RenderedService.associations.payments);
  assert.ok(models.RenderedService.associations.client);
  assert.ok(models.RenderedService.associations.service);
  assert.ok(models.RenderedService.associations.appointment);
  assert.ok(models.Payment.associations.paymentMethod);
  assert.ok(models.Payment.associations.renderedService);
  assert.ok(models.PaymentStatus.associations.renderedServices);
  assert.ok(models.PaymentMethod.associations.payments);
});
