import { Op, col, where as sqlWhere, type WhereOptions } from 'sequelize';
import { combineWhereConditions, escapeLikePattern } from '../catalog/sequelize.catalog.filters';
import type { RenderedServiceListQuery } from './billing.types';

/**
 * Builds the Sequelize where clause for rendered service filters and scope.
 *
 * @param query - Filters, scope and pagination.
 * @returns Sequelize where options.
 */
export function buildRenderedServiceListWhere(query: RenderedServiceListQuery): WhereOptions {
  const conditions: WhereOptions[] = [];
  const { filter, scope } = query;

  if (filter.storeId !== undefined) {
    conditions.push({ storeId: filter.storeId });
  }
  if (filter.clientId !== undefined) {
    conditions.push({ clientId: filter.clientId });
  }
  if (filter.appointmentId !== undefined) {
    conditions.push({ appointmentId: filter.appointmentId });
  }
  if (filter.serviceId !== undefined) {
    conditions.push({ serviceId: filter.serviceId });
  }
  if (filter.paymentStatusId !== undefined) {
    conditions.push({ paymentStatusId: filter.paymentStatusId });
  }
  if (filter.issuedFrom !== undefined) {
    conditions.push({ issuedAt: { [Op.gte]: filter.issuedFrom } });
  }
  if (filter.issuedTo !== undefined) {
    conditions.push({ issuedAt: { [Op.lte]: filter.issuedTo } });
  }
  if (filter.unpaid === true) {
    conditions.push(sqlWhere(col('paid_amount_cents'), { [Op.lt]: col('price_cents') }));
  }
  if (filter.unpaid === false) {
    conditions.push(sqlWhere(col('paid_amount_cents'), { [Op.gte]: col('price_cents') }));
  }
  if (filter.search) {
    conditions.push({ notes: { [Op.iLike]: `%${escapeLikePattern(filter.search)}%` } });
  }

  if (scope) {
    const scopeConditions: WhereOptions[] = [];

    if (scope.storeId !== undefined) {
      scopeConditions.push({ storeId: scope.storeId });
    }
    if (scope.clientIds !== undefined) {
      scopeConditions.push({ clientId: { [Op.in]: [...scope.clientIds] } });
    }

    if (scope.unionScope && scopeConditions.length === 2) {
      conditions.push({ [Op.or]: scopeConditions });
    } else {
      conditions.push(...scopeConditions);
    }
  }

  return combineWhereConditions(conditions);
}
