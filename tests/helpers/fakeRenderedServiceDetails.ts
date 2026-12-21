import type { PaymentRecord } from '../../src/billing/billing.types';
import type { InMemoryPaymentMethodRepository } from './fakePaymentMethodRepository';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');

export interface CreateFakePaymentInput {
  id: number;
  renderedServiceId: number;
  amountCents: number;
  paymentMethodId: number;
  paidAt: Date;
}

/**
 * Resolves a payment method name from the fake catalog.
 *
 * @param repository - Fake payment method repository.
 * @param methodId - Payment method identifier.
 * @returns Resolved method name.
 */
export function resolveFakePaymentMethodName(
  repository: InMemoryPaymentMethodRepository,
  methodId: number,
): string {
  const name = repository.resolveNameSync(methodId);

  if (!name) {
    throw new Error(`Unknown payment method id: ${methodId}`);
  }

  return name;
}

/**
 * Builds a fake payment record with fixed audit timestamps.
 *
 * @param input - Payment fields including resolved method name.
 * @returns Payment record.
 */
export function buildFakePaymentRecord(
  input: CreateFakePaymentInput & { paymentMethod: string },
): PaymentRecord {
  return {
    id: input.id,
    renderedServiceId: input.renderedServiceId,
    amountCents: input.amountCents,
    paymentMethodId: input.paymentMethodId,
    paymentMethod: input.paymentMethod,
    paidAt: new Date(input.paidAt.getTime()),
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
  };
}

/**
 * Filters and orders payments belonging to a rendered service.
 *
 * @param payments - All fake payment records.
 * @param renderedServiceId - Rendered service identifier.
 * @returns Ordered copies of matching payments.
 */
export function selectFakeServicePayments(
  payments: readonly PaymentRecord[],
  renderedServiceId: number,
): PaymentRecord[] {
  return payments
    .filter((payment) => payment.renderedServiceId === renderedServiceId)
    .sort((left, right) => left.paidAt.getTime() - right.paidAt.getTime() || left.id - right.id)
    .map((payment) => ({ ...payment }));
}
