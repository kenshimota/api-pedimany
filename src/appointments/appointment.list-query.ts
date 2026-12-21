import {
  assertAllowedKeys,
  assertPlainObject,
  parsePaginationFields,
  parsePositiveInteger,
  readAliasedField,
  validationError,
} from '../catalog/catalog.validation';
import type { ListAppointmentsInput } from './appointment.types';
import { parseDateBoundary, parseDateOnly } from './appointment.dates';
import { normalizeStatusName } from './appointment.parsing';

const LIST_QUERY_KEYS = new Set([
  'storeId',
  'store_id',
  'clientId',
  'client_id',
  'manicuristId',
  'manicurist_id',
  'status',
  'statusId',
  'status_id',
  'date',
  'from',
  'to',
  'page',
  'pageSize',
  'page_size',
]);

/**
 * Parses a single string query parameter.
 *
 * @param value - Raw query value.
 * @param fieldName - Field name used in error messages.
 * @returns Trimmed string or undefined when absent.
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
 * Parses and validates the date range filters from query parameters.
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
 * Parses list filters, date ranges and pagination for appointments.
 *
 * @param query - Raw Express query object.
 * @returns Validated list input with pagination defaults applied.
 */
export function parseAppointmentListQuery(query: unknown): ListAppointmentsInput {
  const source = assertPlainObject(query);
  assertAllowedKeys(source, LIST_QUERY_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const clientField = readAliasedField(source, 'clientId', 'client_id');
  const manicuristField = readAliasedField(source, 'manicuristId', 'manicurist_id');
  const statusIdField = readAliasedField(source, 'statusId', 'status_id');
  const statusText = parseOptionalStringQuery(source.status, 'status');

  if (statusText !== undefined && statusIdField.present) {
    throw validationError('Use only one of status or statusId');
  }

  const { page, pageSize } = parsePaginationFields(source);
  const { date, from, to } = parseDateFilters(source);

  return {
    storeId: storeField.present ? parsePositiveInteger(storeField.value, 'storeId') : undefined,
    clientId: clientField.present ? parsePositiveInteger(clientField.value, 'clientId') : undefined,
    manicuristId: manicuristField.present
      ? parsePositiveInteger(manicuristField.value, 'manicuristId')
      : undefined,
    status: statusText === undefined ? undefined : normalizeStatusName(statusText),
    statusId: statusIdField.present
      ? parsePositiveInteger(statusIdField.value, 'statusId')
      : undefined,
    date,
    from,
    to,
    page,
    pageSize,
  };
}
