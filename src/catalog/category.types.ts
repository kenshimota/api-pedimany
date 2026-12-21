import type { ListRepositoryResult, PaginatedListResult } from './catalog.types';

export interface ServiceCategoryRecord {
  id: number;
  name: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateServiceCategoryData {
  name: string;
}

export interface UpdateServiceCategoryData {
  name?: string;
  active?: boolean;
}

export type UpdateServiceCategoryInput = UpdateServiceCategoryData;

export interface ListServiceCategoriesInput {
  search?: string;
  active?: boolean;
  page: number;
  pageSize: number;
}

export interface ServiceCategoryListQuery {
  search?: string;
  active?: boolean;
  limit: number;
  offset: number;
}

export type ServiceCategoryListRepositoryResult = ListRepositoryResult<ServiceCategoryRecord>;

export type ServiceCategoryListResult = PaginatedListResult<ServiceCategoryRecord>;
