import { Op, type WhereOptions } from 'sequelize';
import { hasAllowedPhoneCharacters, stripPhoneFormatting } from './client.normalization';
import type { ClientListQuery } from './client.types';

/**
 * Escapes wildcard characters for a PostgreSQL LIKE/ILIKE pattern.
 *
 * @param value - Raw search text.
 * @returns Escaped pattern fragment.
 */
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Normalizes a digit-only phone search fragment for matching formatted input.
 *
 * @param search - Raw search text.
 * @returns Normalized phone fragment or null when not phone-like.
 */
function normalizePhoneSearch(search: string): string | null {
  const trimmed = search.trim();

  if (!hasAllowedPhoneCharacters(trimmed)) {
    return null;
  }

  const normalized = stripPhoneFormatting(trimmed);
  return /^\+?\d{3,15}$/.test(normalized) ? normalized : null;
}

/**
 * Builds the OR clauses used to search clients by name or phone.
 *
 * @param search - Validated search text.
 * @returns Sequelize search conditions.
 */
function buildSearchClauses(search: string): WhereOptions[] {
  const rawPattern = `%${escapeLikePattern(search)}%`;
  const clauses: WhereOptions[] = [
    { fullName: { [Op.iLike]: rawPattern } },
    { phone: { [Op.iLike]: rawPattern } },
  ];
  const normalizedPhone = normalizePhoneSearch(search);

  if (normalizedPhone && normalizedPhone !== search) {
    clauses.push({
      phone: { [Op.iLike]: `%${escapeLikePattern(normalizedPhone)}%` },
    });
  }

  return clauses;
}

/**
 * Builds the Sequelize where clause for client list filters.
 *
 * @param query - Store, search, active and linked client filters.
 * @returns Sequelize where options.
 */
export function buildClientListWhere(query: ClientListQuery): WhereOptions {
  const conditions: WhereOptions[] = [];
  const scopeConditions: WhereOptions[] = [];

  if (query.storeId !== undefined) {
    scopeConditions.push({ storeId: query.storeId });
  }
  if (query.ids !== undefined) {
    scopeConditions.push({ id: { [Op.in]: [...query.ids] } });
  }

  if (scopeConditions.length === 2 && query.unionScope) {
    conditions.push({ [Op.or]: scopeConditions });
  } else {
    conditions.push(...scopeConditions);
  }

  if (query.active !== undefined) {
    conditions.push({ active: query.active });
  }
  if (query.search) {
    conditions.push({ [Op.or]: buildSearchClauses(query.search) });
  }

  if (conditions.length === 0) {
    return {};
  }

  if (conditions.length === 1) {
    return conditions[0] as WhereOptions;
  }

  return { [Op.and]: conditions } as WhereOptions;
}
