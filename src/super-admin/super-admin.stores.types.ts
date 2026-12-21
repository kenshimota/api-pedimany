import type {
  ListStoresInput,
  StoreRecord,
  StoreVerificationStatusName,
} from '../stores/store.types';
import type { StoreVerificationEventRecord } from '../stores/store.verification.types';

export interface SuperAdminStoreDetail extends StoreRecord {
  verificationEvents: StoreVerificationEventRecord[];
}

export interface SuperAdminStoreListInput extends ListStoresInput {
  verificationStatus?: StoreVerificationStatusName;
}

export interface SuperAdminVerificationInput {
  verificationStatus: StoreVerificationStatusName;
  notes: string | null;
}
