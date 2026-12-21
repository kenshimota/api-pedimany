import type { PaymentMethod } from '../models/payment-method.model';
import type { PaymentStatus } from '../models/payment-status.model';
import type { Payment } from '../models/payment.model';
import type { RenderedService } from '../models/rendered-service.model';
import type { PaymentRecord, RenderedServiceDetail, RenderedServiceRecord } from './billing.types';

export type PaymentWithMethod = Payment & { paymentMethod?: PaymentMethod };

export type RenderedServiceWithAssociations = RenderedService & {
  paymentStatus?: PaymentStatus;
  payments?: PaymentWithMethod[];
};

/**
 * Converts a Sequelize payment instance with loaded method into a record.
 *
 * @param instance - Persisted payment instance.
 * @returns Plain payment record including method name.
 */
export function toPaymentRecord(instance: PaymentWithMethod): PaymentRecord {
  if (!instance.paymentMethod) {
    throw new Error('Payment method association was not loaded');
  }

  return {
    id: instance.id,
    renderedServiceId: instance.renderedServiceId,
    amountCents: instance.amountCents,
    paymentMethodId: instance.paymentMethodId,
    paymentMethod: instance.paymentMethod.name,
    paidAt: instance.paidAt,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Converts a Sequelize rendered service instance with loaded status into a record.
 *
 * @param instance - Persisted rendered service instance.
 * @returns Plain rendered service record including payment status name.
 */
export function toRenderedServiceRecord(
  instance: RenderedServiceWithAssociations,
): RenderedServiceRecord {
  if (!instance.paymentStatus) {
    throw new Error('Payment status association was not loaded');
  }

  return {
    id: instance.id,
    storeId: instance.storeId,
    appointmentId: instance.appointmentId,
    clientId: instance.clientId,
    serviceId: instance.serviceId,
    priceCents: instance.priceCents,
    paidAmountCents: instance.paidAmountCents,
    paymentStatusId: instance.paymentStatusId,
    paymentStatus: instance.paymentStatus.name,
    issuedAt: instance.issuedAt,
    notes: instance.notes,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Converts a rendered service instance with loaded payments into a detail record.
 *
 * @param instance - Persisted rendered service instance with payments.
 * @returns Plain detail record including ordered payments.
 */
export function toRenderedServiceDetail(
  instance: RenderedServiceWithAssociations,
): RenderedServiceDetail {
  return {
    ...toRenderedServiceRecord(instance),
    payments: (instance.payments ?? []).map(toPaymentRecord),
  };
}
