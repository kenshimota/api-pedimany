import { parsePositiveInteger, validationError } from './client.normalization';
import { assertPlainObject, readAliasedField } from './client.payload';
import type { ListClientsInput } from './client.types';

const MAX_SEARCH_LENGTH = 150;
const DEFAULT_PAGE = 1;
const MAX_PAGE = 10_000;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/**
 * Parses an optional query value that must be a positive integer.
 *
 * @param value - Raw query value.
 * @param fieldName - Field name used in error messages.
 * @param fallback - Value used when the query parameter is absent.
 * @returns Parsed positive integer or fallback.
 */
function parseOptionalPositiveQuery(
  value: unknown,
  fieldName: string,
  fallback?: number,
): number | undefined {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== 'string') {
    throw validationError(`${fieldName} must be a positive integer`);
  }

  return parsePositiveInteger(value, fieldName);
}

/**
 * Parses an optional boolean query parameter.
 *
 * @param value - Raw query value.
 * @returns Parsed boolean, or undefined when absent.
 */
function parseOptionalBooleanQuery(value: unknown): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string') {
    throw validationError('active must be true or false');
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === 'true' || normalized === '1') {
    return true;
  }

  if (normalized === 'false' || normalized === '0') {
    return false;
  }

  throw validationError('active must be true or false');
}

/**
 * Parses optional raw search query text.
 *
 * @param value - Raw query value.
 * @returns Trimmed search text or undefined when empty/absent.
 */
function parseOptionalSearch(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string') {
    throw validationError('search must be a string');
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return undefined;
  }

  if (trimmed.length > MAX_SEARCH_LENGTH) {
    throw validationError(`search must be at most ${MAX_SEARCH_LENGTH} characters`);
  }

  return trimmed;
}

/**
 * Parses list filters, search and pagination from Express query parameters.
 *
 * @param query - Raw Express query object.
 * @returns Validated list input with pagination defaults applied.
 */
export function parseClientListQuery(query: unknown): ListClientsInput {
  const source = assertPlainObject(query);
  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const searchField = readAliasedField(source, 'search', 'q');
  const pageSizeField = readAliasedField(source, 'pageSize', 'page_size');

  const page = parseOptionalPositiveQuery(source.page, 'page', DEFAULT_PAGE) ?? DEFAULT_PAGE;

  if (page < 1 || page > MAX_PAGE) {
    throw validationError(`page must be between 1 and ${MAX_PAGE}`);
  }

  const parsedPageSize =
    parseOptionalPositiveQuery(pageSizeField.value, 'pageSize', DEFAULT_PAGE_SIZE) ??
    DEFAULT_PAGE_SIZE;

  if (parsedPageSize < 1 || parsedPageSize > MAX_PAGE_SIZE) {
    throw validationError(`pageSize must be between 1 and ${MAX_PAGE_SIZE}`);
  }

  return {
    storeId: storeField.present ? parsePositiveInteger(storeField.value, 'storeId') : undefined,
    search: searchField.present ? parseOptionalSearch(searchField.value) : undefined,
    active: parseOptionalBooleanQuery(source.active),
    page,
    pageSize: parsedPageSize,
  };
}
