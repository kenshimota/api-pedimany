import type {
  ApplyStoreVerificationData,
  ApplyStoreVerificationResult,
  StoreVerificationEventRecord,
} from './store.verification.types';

export interface StoreVerificationRepository {
  /**
   * Lists verification audit events for a store ordered chronologically.
   *
   * @param storeId - Store identifier.
   * @returns Verification events with status names.
   */
  findEventsByStoreId(storeId: number): Promise<StoreVerificationEventRecord[]>;

  /**
   * Applies a verification status transition inside a locked transaction.
   *
   * When the requested status matches the current status nothing is updated
   * and no event is inserted. Returns null when the store does not exist.
   *
   * @param data - Target status, actor, notes and timestamp.
   * @returns Updated store and change flag, or null when absent.
   */
  applyVerification(data: ApplyStoreVerificationData): Promise<ApplyStoreVerificationResult | null>;
}
