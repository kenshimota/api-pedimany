import type { ListStoresInput } from './store.types';
import {
  assertAllowedKeys,
  assertPlainObject,
  parseOptionalBooleanQuery,
  parseOptionalSearchQuery,
  parsePaginationFields,
  readAliasedField,
} from '../catalog/catalog.validation';

const LIST_QUERY_KEYS = new Set(['search', 'q', 'active', 'page', 'pageSize', 'page_size']);

/**
 * Parses list filters, search and pagination for stores.
 *
 * @param query - Raw Express query object.
 * @returns Validated list input with pagination defaults applied.
 */
export function parseStoreListQuery(query: unknown): ListStoresInput {
  const source = assertPlainObject(query);
  assertAllowedKeys(source, LIST_QUERY_KEYS);

  const searchField = readAliasedField(source, 'search', 'q');
  const { page, pageSize } = parsePaginationFields(source);

  return {
    search: searchField.present ? parseOptionalSearchQuery(searchField.value) : undefined,
    active: parseOptionalBooleanQuery(source.active, 'active'),
    page,
    pageSize,
  };
}
