import type { ListServiceCategoriesInput } from './category.types';
import {
  assertAllowedKeys,
  assertPlainObject,
  parseOptionalBooleanQuery,
  parseOptionalSearchQuery,
  parsePaginationFields,
  readAliasedField,
} from './catalog.validation';

const LIST_QUERY_KEYS = new Set(['search', 'q', 'active', 'page', 'pageSize', 'page_size']);

/**
 * Parses list filters, search and pagination for service categories.
 *
 * @param query - Raw Express query object.
 * @returns Validated list input with pagination defaults applied.
 */
export function parseServiceCategoryListQuery(query: unknown): ListServiceCategoriesInput {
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
