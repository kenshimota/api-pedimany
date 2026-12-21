import type { AppointmentRepository } from '../appointments/appointment.repository';
import { endOfUtcDay } from '../appointments/appointment.dates';
import { HttpError } from '../errors/httpError';
import type { PaymentMethodRepository } from './payment-method.repository';
import type { PaymentStatusRepository } from './payment-status.repository';
import {
  PAYMENT_STATUS_NAME,
  type ListRenderedServicesInput,
  type PaymentMethodRecord,
  type PaymentStatusIds,
  type PaymentStatusRecord,
} from './billing.types';

/**
 * Builds the single generic invalid appointment reference error.
 *
 * Missing appointments, appointments from another store and appointments for
 * another client intentionally share the same message to avoid an oracle.
 *
 * @returns HTTP 400 validation error.
 */
function invalidAppointmentError(): HttpError {
  return new HttpError(
    400,
    'INVALID_APPOINTMENT',
    'appointmentId is not valid for storeId and clientId',
  );
}

/**
 * Loads and validates that an appointment exists, belongs to the store and
 * matches the rendered service client.
 *
 * The appointment service is intentionally not required to match the rendered
 * service because additional services can be registered for one appointment.
 *
 * @param repository - Appointment repository.
 * @param appointmentId - Candidate appointment identifier.
 * @param storeId - Rendered service store identifier.
 * @param clientId - Rendered service client identifier.
 */
export async function assertAppointmentBelongsToStoreAndClient(
  repository: AppointmentRepository,
  appointmentId: number,
  storeId: number,
  clientId: number,
): Promise<void> {
  const appointment = await repository.findById(appointmentId);

  if (!appointment || appointment.storeId !== storeId || appointment.clientId !== clientId) {
    throw invalidAppointmentError();
  }
}

/**
 * Loads and validates a payment method identifier.
 *
 * @param repository - Payment method repository.
 * @param paymentMethodId - Candidate payment method identifier.
 * @returns Payment method record.
 */
export async function assertPaymentMethodExists(
  repository: PaymentMethodRepository,
  paymentMethodId: number,
): Promise<PaymentMethodRecord> {
  const method = await repository.findById(paymentMethodId);

  if (!method) {
    throw new HttpError(400, 'INVALID_PAYMENT_METHOD', 'paymentMethodId is not valid');
  }

  return method;
}

/**
 * Loads a payment status by name or fails with an internal configuration error.
 *
 * @param repository - Payment status repository.
 * @param name - Required status name.
 * @returns Payment status record.
 */
export async function requirePaymentStatusByName(
  repository: PaymentStatusRepository,
  name: string,
): Promise<PaymentStatusRecord> {
  const status = await repository.findByName(name);

  if (!status) {
    throw new Error(`Missing payment status: ${name}`);
  }

  return status;
}

/**
 * Resolves the three payment status identifiers needed for amount transitions.
 *
 * @param repository - Payment status repository.
 * @returns Payment status identifiers keyed by status name.
 */
export async function resolvePaymentStatusIds(
  repository: PaymentStatusRepository,
): Promise<PaymentStatusIds> {
  const unpaid = await requirePaymentStatusByName(repository, PAYMENT_STATUS_NAME.unpaid);
  const partial = await requirePaymentStatusByName(repository, PAYMENT_STATUS_NAME.partial);
  const paid = await requirePaymentStatusByName(repository, PAYMENT_STATUS_NAME.paid);

  return { unpaid: unpaid.id, partial: partial.id, paid: paid.id };
}

/**
 * Resolves a payment status list filter from a status name or identifier.
 *
 * @param repository - Payment status repository.
 * @param input - Parsed list input.
 * @returns Resolved status identifier or undefined when not filtered.
 */
export async function resolveListPaymentStatusId(
  repository: PaymentStatusRepository,
  input: ListRenderedServicesInput,
): Promise<number | undefined> {
  if (input.status !== undefined) {
    const status = await repository.findByName(input.status);

    if (!status) {
      throw new HttpError(400, 'INVALID_PAYMENT_STATUS', 'status is not valid');
    }

    return status.id;
  }

  if (input.paymentStatusId !== undefined) {
    const status = await repository.findById(input.paymentStatusId);

    if (!status) {
      throw new HttpError(400, 'INVALID_PAYMENT_STATUS', 'paymentStatusId is not valid');
    }

    return status.id;
  }

  return undefined;
}

/**
 * Resolves the issued range from date or from/to filters.
 *
 * @param input - Parsed list input.
 * @returns Issued range bounds in UTC.
 */
export function resolveListIssuedRange(input: ListRenderedServicesInput): {
  issuedFrom?: Date;
  issuedTo?: Date;
} {
  if (input.date) {
    return { issuedFrom: input.date, issuedTo: endOfUtcDay(input.date) };
  }

  return { issuedFrom: input.from, issuedTo: input.to };
}
