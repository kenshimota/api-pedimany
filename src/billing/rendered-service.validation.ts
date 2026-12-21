import type { CreateRenderedServiceInput, RegisterPaymentInput } from './billing.types';
import {
  assertAllowedKeys,
  assertPlainObject,
  normalizeOptionalText,
  parseBodyInteger,
  parsePositiveInteger,
  readAliasedField,
  validationError,
} from '../catalog/catalog.validation';
import { parseIsoDateTime } from '../appointments/appointment.dates';

const MAX_NOTES_LENGTH = 5000;
const CREATE_KEYS = new Set([
  'storeId',
  'store_id',
  'appointmentId',
  'appointment_id',
  'clientId',
  'client_id',
  'serviceId',
  'service_id',
  'issuedAt',
  'issued_at',
  'notes',
  'paidAmountCents',
  'paid_amount_cents',
  'paymentMethodId',
  'payment_method_id',
]);
const PAYMENT_KEYS = new Set([
  'amountCents',
  'amount_cents',
  'paymentMethodId',
  'payment_method_id',
  'paidAt',
  'paid_at',
]);

/**
 * Parses a required strict JSON positive integer identifier.
 *
 * @param field - Aliased field read result.
 * @param fieldName - Field name used in error messages.
 * @returns Validated positive integer identifier.
 */
function parseRequiredBodyId(
  field: { present: boolean; value: unknown },
  fieldName: string,
): number {
  if (!field.present || field.value === undefined) {
    throw validationError(`${fieldName} is required`);
  }

  return parseBodyInteger(field.value, fieldName, 1, 'a positive integer');
}

/**
 * Parses an optional strict JSON positive integer identifier, treating null as absent.
 *
 * @param field - Aliased field read result.
 * @param fieldName - Field name used in error messages.
 * @returns Validated positive integer identifier or undefined.
 */
function parseOptionalBodyId(
  field: { present: boolean; value: unknown },
  fieldName: string,
): number | undefined {
  if (!field.present || field.value === undefined || field.value === null) {
    return undefined;
  }

  return parseBodyInteger(field.value, fieldName, 1, 'a positive integer');
}

/**
 * Parses an optional strict non-negative integer amount in cents.
 *
 * @param field - Aliased field read result.
 * @param fieldName - Field name used in error messages.
 * @param fallback - Value used when the field is absent.
 * @returns Validated amount in cents.
 */
function parseOptionalNonNegativeAmount(
  field: { present: boolean; value: unknown },
  fieldName: string,
  fallback: number,
): number {
  if (!field.present || field.value === undefined) {
    return fallback;
  }

  return parseBodyInteger(field.value, fieldName, 0, 'greater than or equal to 0');
}

/**
 * Parses and validates a rendered service creation request body.
 *
 * The charged price is always derived from the catalog service; price fields
 * are rejected as unknown inputs so callers cannot override the snapshot.
 *
 * @param payload - Raw request body.
 * @returns Validated create input; storeId may still be resolved by policy.
 */
export function parseCreateRenderedServiceInput(payload: unknown): CreateRenderedServiceInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, CREATE_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const appointmentField = readAliasedField(source, 'appointmentId', 'appointment_id');
  const clientField = readAliasedField(source, 'clientId', 'client_id');
  const serviceField = readAliasedField(source, 'serviceId', 'service_id');
  const issuedField = readAliasedField(source, 'issuedAt', 'issued_at');
  const notesField = readAliasedField(source, 'notes', 'notes');
  const paidField = readAliasedField(source, 'paidAmountCents', 'paid_amount_cents');
  const methodField = readAliasedField(source, 'paymentMethodId', 'payment_method_id');

  const paidAmountCents = parseOptionalNonNegativeAmount(paidField, 'paidAmountCents', 0);
  const paymentMethodId = parseOptionalBodyId(methodField, 'paymentMethodId');

  if (paidAmountCents > 0 && paymentMethodId === undefined) {
    throw validationError('paymentMethodId is required when paidAmountCents is greater than 0');
  }

  if (paidAmountCents === 0 && paymentMethodId !== undefined) {
    throw validationError('paymentMethodId requires paidAmountCents greater than 0');
  }

  return {
    storeId:
      storeField.present && storeField.value !== undefined
        ? parseBodyInteger(storeField.value, 'storeId', 1, 'a positive integer')
        : undefined,
    appointmentId: parseOptionalBodyId(appointmentField, 'appointmentId'),
    clientId: parseRequiredBodyId(clientField, 'clientId'),
    serviceId: parseRequiredBodyId(serviceField, 'serviceId'),
    issuedAt: issuedField.present ? parseIsoDateTime(issuedField.value, 'issuedAt') : undefined,
    notes: notesField.present
      ? normalizeOptionalText(notesField.value, 'notes', MAX_NOTES_LENGTH)
      : null,
    paidAmountCents,
    paymentMethodId,
  };
}

/**
 * Parses and validates a payment registration request body.
 *
 * @param payload - Raw request body.
 * @returns Validated payment input with optional UTC timestamp.
 */
export function parseRegisterPaymentInput(payload: unknown): RegisterPaymentInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, PAYMENT_KEYS);

  const amountField = readAliasedField(source, 'amountCents', 'amount_cents');
  const methodField = readAliasedField(source, 'paymentMethodId', 'payment_method_id');
  const paidAtField = readAliasedField(source, 'paidAt', 'paid_at');

  if (!amountField.present || amountField.value === undefined) {
    throw validationError('amountCents is required');
  }

  if (!methodField.present || methodField.value === undefined) {
    throw validationError('paymentMethodId is required');
  }

  return {
    amountCents: parseBodyInteger(amountField.value, 'amountCents', 1, 'greater than 0'),
    paymentMethodId: parseBodyInteger(
      methodField.value,
      'paymentMethodId',
      1,
      'a positive integer',
    ),
    paidAt: paidAtField.present ? parseIsoDateTime(paidAtField.value, 'paidAt') : undefined,
  };
}

/**
 * Parses a rendered service identifier from a route parameter.
 *
 * @param raw - Raw route parameter.
 * @returns Positive integer identifier.
 */
export function parseRenderedServiceId(raw: unknown): number {
  return parsePositiveInteger(raw, 'id');
}
