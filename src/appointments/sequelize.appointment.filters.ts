import { Op, type WhereOptions } from 'sequelize';
import { combineWhereConditions } from '../catalog/sequelize.catalog.filters';
import type { AppointmentListQuery } from './appointment.types';

/**
 * Builds the Sequelize where clause for appointment list filters and scope.
 *
 * @param query - Filters, scope and pagination.
 * @returns Sequelize where options.
 */
export function buildAppointmentListWhere(query: AppointmentListQuery): WhereOptions {
  const conditions: WhereOptions[] = [];
  const { filter, scope } = query;

  if (filter.storeId !== undefined) {
    conditions.push({ storeId: filter.storeId });
  }
  if (filter.clientId !== undefined) {
    conditions.push({ clientId: filter.clientId });
  }
  if (filter.manicuristId !== undefined) {
    conditions.push({ manicuristId: filter.manicuristId });
  }
  if (filter.statusId !== undefined) {
    conditions.push({ statusId: filter.statusId });
  }
  if (filter.startsFrom !== undefined && filter.startsTo !== undefined) {
    conditions.push({
      startsAt: { [Op.gte]: filter.startsFrom, [Op.lte]: filter.startsTo },
    });
  } else if (filter.startsFrom !== undefined) {
    conditions.push({ startsAt: { [Op.gte]: filter.startsFrom } });
  } else if (filter.startsTo !== undefined) {
    conditions.push({ startsAt: { [Op.lte]: filter.startsTo } });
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
