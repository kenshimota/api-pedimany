export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ListRepositoryResult<T> {
  rows: T[];
  count: number;
}

export interface PaginatedListResult<T> {
  data: T[];
  pagination: Pagination;
}
