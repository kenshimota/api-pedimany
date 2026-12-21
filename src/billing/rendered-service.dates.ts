import { validationError } from '../catalog/catalog.validation';
import { PAYMENT_STATUS_NAME, type PaymentStatusName } from './billing.types';

/**
 * Resolves the payment status name from paid and total price amounts.
 *
 * A zero-price service with zero paid is considered fully paid (`paid`).
 *
 * @param paidAmountCents - Amount paid so far in cents.
 * @param priceCents - Total price in cents.
 * @returns `paid` when covered, `unpaid` when nothing is paid on a positive price, otherwise `partial`.
 */
export function paymentStatusNameForAmount(
  paidAmountCents: number,
  priceCents: number,
): PaymentStatusName {
  if (paidAmountCents >= priceCents) {
    return PAYMENT_STATUS_NAME.paid;
  }

  if (paidAmountCents === 0 && priceCents > 0) {
    return PAYMENT_STATUS_NAME.unpaid;
  }

  return PAYMENT_STATUS_NAME.partial;
}

/**
 * Rejects timestamps in the future relative to the current instant.
 *
 * Past timestamps are allowed to record historical issuances and payments.
 *
 * @param value - Candidate timestamp normalized to UTC.
 * @param now - Current instant from the injected clock.
 * @param fieldName - Field name used in error messages.
 */
export function assertNotFuture(value: Date, now: Date, fieldName: string): void {
  if (value.getTime() > now.getTime()) {
    throw validationError(`${fieldName} must not be in the future`);
  }
}
