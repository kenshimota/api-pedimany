import type { StoreRecord, StoreVerificationStatusName } from './store.types';

export interface StoreVerificationEventRecord {
  id: number;
  storeId: number;
  verificationStatus: StoreVerificationStatusName;
  changedByUserId: number;
  notes: string | null;
  createdAt: Date;
}

export interface ApplyStoreVerificationData {
  storeId: number;
  verificationStatus: StoreVerificationStatusName;
  actorId: number;
  notes: string | null;
  now: Date;
}

export interface ApplyStoreVerificationResult {
  store: StoreRecord;
  changed: boolean;
}

export interface SuperAdminStoreDetail extends StoreRecord {
  verificationEvents: StoreVerificationEventRecord[];
}

export interface SuperAdminStoreListInput {
  search?: string;
  active?: boolean;
  verificationStatus?: StoreVerificationStatusName;
  page: number;
  pageSize: number;
}

export interface SuperAdminVerificationInput {
  verificationStatus: StoreVerificationStatusName;
  notes: string | null;
}
