import { Op, type WhereOptions } from 'sequelize';
import type { ServiceCategoryListQuery } from './category.types';
import { combineWhereConditions, escapeLikePattern } from './sequelize.catalog.filters';

/**
 * Builds the Sequelize where clause for category list filters.
 *
 * @param query - Search and active filters.
 * @returns Sequelize where options.
 */
export function buildCategoryListWhere(query: ServiceCategoryListQuery): WhereOptions {
  const conditions: WhereOptions[] = [];

  if (query.active !== undefined) {
    conditions.push({ active: query.active });
  }
  if (query.search) {
    conditions.push({
      name: { [Op.iLike]: `%${escapeLikePattern(query.search)}%` },
    });
  }

  return combineWhereConditions(conditions);
}
