import type { ListServicesInput } from './service.types';
import {
  assertAllowedKeys,
  assertPlainObject,
  parseOptionalBooleanQuery,
  parseOptionalSearchQuery,
  parsePaginationFields,
  parsePositiveInteger,
  readAliasedField,
} from './catalog.validation';

const LIST_QUERY_KEYS = new Set([
  'storeId',
  'store_id',
  'categoryId',
  'category_id',
  'search',
  'q',
  'active',
  'page',
  'pageSize',
  'page_size',
]);

/**
 * Parses list filters, search and pagination for services.
 *
 * @param query - Raw Express query object.
 * @returns Validated list input with pagination defaults applied.
 */
export function parseServiceListQuery(query: unknown): ListServicesInput {
  const source = assertPlainObject(query);
  assertAllowedKeys(source, LIST_QUERY_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const categoryField = readAliasedField(source, 'categoryId', 'category_id');
  const searchField = readAliasedField(source, 'search', 'q');
  const { page, pageSize } = parsePaginationFields(source);

  return {
    storeId: storeField.present ? parsePositiveInteger(storeField.value, 'storeId') : undefined,
    categoryId: categoryField.present
      ? parsePositiveInteger(categoryField.value, 'categoryId')
      : undefined,
    search: searchField.present ? parseOptionalSearchQuery(searchField.value) : undefined,
    active: parseOptionalBooleanQuery(source.active, 'active'),
    page,
    pageSize,
  };
}
