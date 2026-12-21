import type { ListRepositoryResult, PaginatedListResult } from './catalog.types';

export interface ServiceRecord {
  id: number;
  storeId: number;
  categoryId: number;
  name: string;
  description: string | null;
  priceCents: number;
  durationMinutes: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateServiceData {
  storeId: number;
  categoryId: number;
  name: string;
  description: string | null;
  priceCents: number;
  durationMinutes: number;
}

export interface UpdateServiceData {
  storeId?: number;
  categoryId?: number;
  name?: string;
  description?: string | null;
  priceCents?: number;
  durationMinutes?: number;
  active?: boolean;
}

export interface CreateServiceInput {
  storeId?: number;
  categoryId: number;
  name: string;
  description: string | null;
  priceCents: number;
  durationMinutes: number;
}

export type UpdateServiceInput = UpdateServiceData;

export interface ListServicesInput {
  storeId?: number;
  categoryId?: number;
  search?: string;
  active?: boolean;
  page: number;
  pageSize: number;
}

export interface ServiceListQuery {
  storeId?: number;
  categoryId?: number;
  search?: string;
  active?: boolean;
  limit: number;
  offset: number;
}

export type ServiceListRepositoryResult = ListRepositoryResult<ServiceRecord>;

export type ServiceListResult = PaginatedListResult<ServiceRecord>;
