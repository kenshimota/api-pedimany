import type { Pagination } from './catalog.types';

/**
 * Calculates the SQL offset for a one-based page.
 *
 * @param page - One-based page number.
 * @param pageSize - Number of records per page.
 * @returns Offset to apply to the repository query.
 */
export function calculateOffset(page: number, pageSize: number): number {
  return (page - 1) * pageSize;
}

/**
 * Builds the pagination metadata returned by catalog list endpoints.
 *
 * @param page - One-based page number.
 * @param pageSize - Number of records per page.
 * @param total - Total number of matching records.
 * @returns Pagination metadata.
 */
export function buildPagination(page: number, pageSize: number, total: number): Pagination {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  };
}
