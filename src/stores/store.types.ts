import type { ServiceRecord } from '../catalog/service.types';
import type { ListRepositoryResult, PaginatedListResult } from '../catalog/catalog.types';

export const STORE_VERIFICATION_UNVERIFIED = 'unverified';
export const STORE_VERIFICATION_VERIFIED = 'verified';

export type StoreVerificationStatusName =
  typeof STORE_VERIFICATION_UNVERIFIED | typeof STORE_VERIFICATION_VERIFIED;

export interface StoreRecord {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  active: boolean;
  verificationStatus: StoreVerificationStatusName;
  verifiedAt: Date | null;
  verifiedByUserId: number | null;
  verificationNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicStoreRecord {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  verificationStatus: StoreVerificationStatusName;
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

export type CreateStoreInput = CreateStoreData;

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
  verificationStatus?: StoreVerificationStatusName;
  limit: number;
  offset: number;
}

export type StoreListRepositoryResult = ListRepositoryResult<StoreRecord>;

export type StoreListResult = PaginatedListResult<StoreView>;
