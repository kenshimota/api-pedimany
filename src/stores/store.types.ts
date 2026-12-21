import type { ServiceRecord } from '../catalog/service.types';
import type { ListRepositoryResult, PaginatedListResult } from '../catalog/catalog.types';

export interface StoreRecord {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicStoreRecord {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
}

export interface StoreManicuristSummary {
  id: number;
  fullName: string;
}

export interface StoreDetail extends StoreRecord {
  manicurists: StoreManicuristSummary[];
  services: ServiceRecord[];
}

export interface PublicStoreDetail extends PublicStoreRecord {
  manicurists: StoreManicuristSummary[];
  services: ServiceRecord[];
}

export type StoreView = StoreRecord | PublicStoreRecord;

export type StoreDetailView = StoreDetail | PublicStoreDetail;

export interface CreateStoreData {
  name: string;
  address: string | null;
  phone: string | null;
}

export interface UpdateStoreData {
  name?: string;
  address?: string | null;
  phone?: string | null;
  active?: boolean;
}

export interface CreateStoreInput {
  name: string;
  address: string | null;
  phone: string | null;
}

export type UpdateStoreInput = UpdateStoreData;

export interface ListStoresInput {
  search?: string;
  active?: boolean;
  page: number;
  pageSize: number;
}

export interface StoreListQuery {
  search?: string;
  active?: boolean;
  limit: number;
  offset: number;
}

export type StoreListRepositoryResult = ListRepositoryResult<StoreRecord>;

export type StoreListResult = PaginatedListResult<StoreView>;
