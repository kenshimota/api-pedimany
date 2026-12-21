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
