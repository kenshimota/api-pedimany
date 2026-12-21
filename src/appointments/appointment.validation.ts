import type {
  ChangeStatusInput,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from './appointment.types';
import {
  assertAllowedKeys,
  assertPlainObject,
  parsePositiveInteger,
  readAliasedField,
  validationError,
} from '../catalog/catalog.validation';
import { parseIsoDateTime } from './appointment.dates';
import {
  normalizeAppointmentNotes,
  normalizeStatusName,
  parseBodyPositiveInteger,
} from './appointment.parsing';

const CREATE_KEYS = new Set([
  'storeId',
  'store_id',
  'clientId',
  'client_id',
  'serviceId',
  'service_id',
  'manicuristId',
  'manicurist_id',
  'startsAt',
  'starts_at',
  'notes',
]);
const UPDATE_KEYS = new Set([
  'serviceId',
  'service_id',
  'manicuristId',
  'manicurist_id',
  'startsAt',
  'starts_at',
  'notes',
]);
const STATUS_KEYS = new Set(['status', 'statusId', 'status_id']);

/**
 * Parses a strict body identifier field that must be present.
 *
 * @param field - Aliased field read result.
 * @param fieldName - Field name used in error messages.
 * @returns Validated positive integer.
 */
function parseRequiredBodyId(
  field: { present: boolean; value: unknown },
  fieldName: string,
): number {
  if (!field.present) {
    throw validationError(`${fieldName} is required`);
  }

  return parseBodyPositiveInteger(field.value, fieldName);
}

/**
 * Parses and validates an appointment creation request body.
 *
 * @param payload - Raw request body.
 * @returns Validated create input; storeId may be resolved by policy.
 */
export function parseCreateAppointmentInput(payload: unknown): CreateAppointmentInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, CREATE_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const clientField = readAliasedField(source, 'clientId', 'client_id');
  const serviceField = readAliasedField(source, 'serviceId', 'service_id');
  const manicuristField = readAliasedField(source, 'manicuristId', 'manicurist_id');
  const startsField = readAliasedField(source, 'startsAt', 'starts_at');
  const notesField = readAliasedField(source, 'notes', 'notes');

  if (!startsField.present) {
    throw validationError('startsAt is required');
  }

  return {
    storeId:
      storeField.present && storeField.value !== undefined
        ? parsePositiveInteger(storeField.value, 'storeId')
        : undefined,
    clientId: parseRequiredBodyId(clientField, 'clientId'),
    serviceId: parseRequiredBodyId(serviceField, 'serviceId'),
    manicuristId: parseRequiredBodyId(manicuristField, 'manicuristId'),
    startsAt: parseIsoDateTime(startsField.value, 'startsAt'),
    notes: normalizeAppointmentNotes(notesField.value),
  };
}

/**
 * Parses and validates a partial appointment update request body.
 *
 * `storeId` and `clientId` are intentionally rejected: appointments cannot
 * move between stores or change owner through this endpoint.
 *
 * @param payload - Raw request body.
 * @returns Validated update input with only present fields.
 */
export function parseUpdateAppointmentInput(payload: unknown): UpdateAppointmentInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, UPDATE_KEYS);

  const serviceField = readAliasedField(source, 'serviceId', 'service_id');
  const manicuristField = readAliasedField(source, 'manicuristId', 'manicurist_id');
  const startsField = readAliasedField(source, 'startsAt', 'starts_at');
  const notesField = readAliasedField(source, 'notes', 'notes');

  if (
    !serviceField.present &&
    !manicuristField.present &&
    !startsField.present &&
    !notesField.present
  ) {
    throw validationError('At least one field is required');
  }

  const update: UpdateAppointmentInput = {};

  if (serviceField.present) {
    update.serviceId = parseBodyPositiveInteger(serviceField.value, 'serviceId');
  }
  if (manicuristField.present) {
    update.manicuristId = parseBodyPositiveInteger(manicuristField.value, 'manicuristId');
  }
  if (startsField.present) {
    update.startsAt = parseIsoDateTime(startsField.value, 'startsAt');
  }
  if (notesField.present) {
    update.notes = normalizeAppointmentNotes(notesField.value);
  }

  return update;
}

/**
 * Parses a status change request body accepting a status name or catalog id.
 *
 * @param payload - Raw request body.
 * @returns Validated status target.
 */
export function parseChangeStatusInput(payload: unknown): ChangeStatusInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, STATUS_KEYS);

  const statusField = readAliasedField(source, 'status', 'status');
  const statusIdField = readAliasedField(source, 'statusId', 'status_id');

  if (!statusField.present && !statusIdField.present) {
    throw validationError('status or statusId is required');
  }

  if (statusField.present && statusIdField.present) {
    throw validationError('Use only one of status or statusId');
  }

  return statusField.present
    ? { status: normalizeStatusName(statusField.value) }
    : { statusId: parseBodyPositiveInteger(statusIdField.value, 'statusId') };
}

/**
 * Parses an appointment identifier from a route parameter.
 *
 * @param raw - Raw route parameter.
 * @returns Positive integer identifier.
 */
export function parseAppointmentId(raw: unknown): number {
  return parsePositiveInteger(raw, 'id');
}
