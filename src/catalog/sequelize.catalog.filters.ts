import { Op, type WhereOptions } from 'sequelize';

/**
 * Escapes wildcard characters for a PostgreSQL ILIKE pattern.
 *
 * @param value - Raw search text.
 * @returns Escaped pattern fragment.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Combines Sequelize where conditions with AND semantics.
 *
 * @param conditions - Conditions collected from query filters.
 * @returns Combined Sequelize where options.
 */
export function combineWhereConditions(conditions: WhereOptions[]): WhereOptions {
  if (conditions.length === 0) {
    return {};
  }

  if (conditions.length === 1) {
    return conditions[0] as WhereOptions;
  }

  return { [Op.and]: conditions } as WhereOptions;
}
