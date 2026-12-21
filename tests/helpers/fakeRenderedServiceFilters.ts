import type {
  RenderedServiceListFilter,
  RenderedServiceListScope,
  RenderedServiceRecord,
} from '../../src/billing/billing.types';

/**
 * Checks whether a rendered service row matches list filters.
 *
 * @param row - Candidate rendered service row.
 * @param filter - Validated list filters.
 * @returns True when the row matches every filter.
 */
export function matchesRenderedServiceFilters(
  row: RenderedServiceRecord,
  filter: RenderedServiceListFilter,
): boolean {
  const search = filter.search?.toLowerCase();

  if (filter.storeId !== undefined && row.storeId !== filter.storeId) {
    return false;
  }
  if (filter.clientId !== undefined && row.clientId !== filter.clientId) {
    return false;
  }
  if (filter.appointmentId !== undefined && row.appointmentId !== filter.appointmentId) {
    return false;
  }
  if (filter.serviceId !== undefined && row.serviceId !== filter.serviceId) {
    return false;
  }
  if (filter.paymentStatusId !== undefined && row.paymentStatusId !== filter.paymentStatusId) {
    return false;
  }
  if (filter.issuedFrom !== undefined && row.issuedAt.getTime() < filter.issuedFrom.getTime()) {
    return false;
  }
  if (filter.issuedTo !== undefined && row.issuedAt.getTime() > filter.issuedTo.getTime()) {
    return false;
  }
  if (filter.unpaid === true && row.paidAmountCents >= row.priceCents) {
    return false;
  }
  if (filter.unpaid === false && row.paidAmountCents < row.priceCents) {
    return false;
  }
  if (search && !(row.notes?.toLowerCase().includes(search) ?? false)) {
    return false;
  }

  return true;
}

/**
 * Checks whether a rendered service row satisfies the role scope restriction.
 *
 * @param row - Candidate rendered service row.
 * @param scope - Optional role scope restriction.
 * @returns True when the row is inside scope.
 */
export function matchesRenderedServiceScope(
  row: RenderedServiceRecord,
  scope?: RenderedServiceListScope,
): boolean {
  if (!scope) {
    return true;
  }

  if (scope.unionScope && scope.storeId !== undefined && scope.clientIds !== undefined) {
    return row.storeId === scope.storeId || scope.clientIds.includes(row.clientId);
  }

  if (scope.storeId !== undefined && row.storeId !== scope.storeId) {
    return false;
  }

  if (scope.clientIds !== undefined && !scope.clientIds.includes(row.clientId)) {
    return false;
  }

  return true;
}
