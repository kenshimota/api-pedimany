import { Op, type WhereOptions } from 'sequelize';
import type { ServiceListQuery } from './service.types';
import { combineWhereConditions, escapeLikePattern } from './sequelize.catalog.filters';

/**
 * Builds the OR clauses used to search services by name or description.
 *
 * @param search - Validated search text.
 * @returns Sequelize search conditions.
 */
function buildSearchClauses(search: string): WhereOptions[] {
  const pattern = `%${escapeLikePattern(search)}%`;

  return [{ name: { [Op.iLike]: pattern } }, { description: { [Op.iLike]: pattern } }];
}

/**
 * Builds the Sequelize where clause for service list filters.
 *
 * @param query - Store, category, search and active filters.
 * @returns Sequelize where options.
 */
export function buildServiceListWhere(query: ServiceListQuery): WhereOptions {
  const conditions: WhereOptions[] = [];

  if (query.storeId !== undefined) {
    conditions.push({ storeId: query.storeId });
  }
  if (query.categoryId !== undefined) {
    conditions.push({ categoryId: query.categoryId });
  }
  if (query.active !== undefined) {
    conditions.push({ active: query.active });
  }
  if (query.search) {
    conditions.push({ [Op.or]: buildSearchClauses(query.search) });
  }

  return combineWhereConditions(conditions);
}
