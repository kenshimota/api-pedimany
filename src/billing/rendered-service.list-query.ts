import {
  assertAllowedKeys,
  assertPlainObject,
  parseOptionalBooleanQuery,
  parseOptionalSearchQuery,
  parsePaginationFields,
  parsePositiveInteger,
  readAliasedField,
  validationError,
} from '../catalog/catalog.validation';
import { parseDateBoundary, parseDateOnly } from '../appointments/appointment.dates';
import { normalizeStatusName } from '../appointments/appointment.parsing';
import type { ListRenderedServicesInput, PaymentListInput } from './billing.types';

const LIST_QUERY_KEYS = new Set([
  'storeId',
  'store_id',
  'clientId',
  'client_id',
  'appointmentId',
  'appointment_id',
  'serviceId',
  'service_id',
  'paymentStatusId',
  'payment_status_id',
  'statusId',
  'status_id',
  'status',
  'date',
  'from',
  'to',
  'unpaid',
  'pending',
  'search',
  'q',
  'page',
  'pageSize',
  'page_size',
]);
const PAYMENT_LIST_QUERY_KEYS = new Set(['page', 'pageSize', 'page_size']);

/**
 * Parses an optional string query parameter.
 *
 * @param value - Raw query value.
 * @param fieldName - Field name used in error messages.
 * @returns Trimmed string or undefined when absent/empty.
 */
function parseOptionalStringQuery(value: unknown, fieldName: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string') {
    throw validationError(`${fieldName} must be a string`);
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Parses the issued date range filters from query parameters.
 *
 * @param source - Query object already validated as a plain object.
 * @returns Parsed UTC date bounds.
 */
function parseDateFilters(source: Record<string, unknown>): {
  date?: Date;
  from?: Date;
  to?: Date;
} {
  const hasDate = source.date !== undefined;
  const hasFrom = source.from !== undefined;
  const hasTo = source.to !== undefined;

  if (hasDate && (hasFrom || hasTo)) {
    throw validationError('Use either date or from/to, not both');
  }

  if (hasDate) {
    return { date: parseDateOnly(source.date, 'date') };
  }

  const from = hasFrom ? parseDateBoundary(source.from, 'from', 'start') : undefined;
  const to = hasTo ? parseDateBoundary(source.to, 'to', 'end') : undefined;

  if (from && to && from.getTime() > to.getTime()) {
    throw validationError('from must be before or equal to to');
  }

  return { from, to };
}

/**
 * Parses the `unpaid` and `pending` alias filters for not fully paid services.
 *
 * @param source - Query object already validated as a plain object.
 * @returns Parsed pending filter or undefined when absent.
 */
function parsePendingFilter(source: Record<string, unknown>): boolean | undefined {
  const unpaid = parseOptionalBooleanQuery(source.unpaid, 'unpaid');
  const pending = parseOptionalBooleanQuery(source.pending, 'pending');

  if (unpaid !== undefined && pending !== undefined && unpaid !== pending) {
    throw validationError('unpaid and pending must have the same value');
  }

  return unpaid ?? pending;
}

/**
 * Parses and validates rendered service list filters and pagination.
 *
 * @param query - Raw Express query object.
 * @returns Validated list input with pagination defaults applied.
 */
export function parseRenderedServiceListQuery(query: unknown): ListRenderedServicesInput {
  const source = assertPlainObject(query);
  assertAllowedKeys(source, LIST_QUERY_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const clientField = readAliasedField(source, 'clientId', 'client_id');
  const appointmentField = readAliasedField(source, 'appointmentId', 'appointment_id');
  const serviceField = readAliasedField(source, 'serviceId', 'service_id');
  const paymentStatusIdField = readAliasedField(source, 'paymentStatusId', 'payment_status_id');
  const statusIdField = readAliasedField(source, 'statusId', 'status_id');
  const statusText = parseOptionalStringQuery(source.status, 'status');
  const searchField = readAliasedField(source, 'search', 'q');

  if (paymentStatusIdField.present && statusIdField.present) {
    throw validationError('Use only one of paymentStatusId or statusId');
  }

  const statusIdFieldUsed = paymentStatusIdField.present ? paymentStatusIdField : statusIdField;

  if (statusText !== undefined && statusIdFieldUsed.present) {
    throw validationError('Use only one of status or paymentStatusId');
  }

  const { page, pageSize } = parsePaginationFields(source);
  const { date, from, to } = parseDateFilters(source);

  return {
    storeId: storeField.present ? parsePositiveInteger(storeField.value, 'storeId') : undefined,
    clientId: clientField.present ? parsePositiveInteger(clientField.value, 'clientId') : undefined,
    appointmentId: appointmentField.present
      ? parsePositiveInteger(appointmentField.value, 'appointmentId')
      : undefined,
    serviceId: serviceField.present
      ? parsePositiveInteger(serviceField.value, 'serviceId')
      : undefined,
    paymentStatusId: statusIdFieldUsed.present
      ? parsePositiveInteger(statusIdFieldUsed.value, 'paymentStatusId')
      : undefined,
    status: statusText === undefined ? undefined : normalizeStatusName(statusText),
    date,
    from,
    to,
    unpaid: parsePendingFilter(source),
    search: searchField.present ? parseOptionalSearchQuery(searchField.value) : undefined,
    page,
    pageSize,
  };
}

/**
 * Parses pagination for the payments list of a rendered service.
 *
 * @param query - Raw Express query object.
 * @returns Validated pagination input.
 */
export function parsePaymentListQuery(query: unknown): PaymentListInput {
  const source = assertPlainObject(query);
  assertAllowedKeys(source, PAYMENT_LIST_QUERY_KEYS);
  return parsePaginationFields(source);
}
