import type { StoreVerificationRepository } from '../../src/stores/store.verification.repository';
import type {
  ApplyStoreVerificationData,
  ApplyStoreVerificationResult,
  StoreVerificationEventRecord,
} from '../../src/stores/store.verification.types';
import { STORE_VERIFICATION_VERIFIED } from '../../src/stores/store.types';
import type { InMemoryStoreRepository } from './fakeStoreRepository';

/**
 * In-memory store verification repository used to test super-admin routes.
 */
export class InMemoryStoreVerificationRepository implements StoreVerificationRepository {
  public readonly events: StoreVerificationEventRecord[] = [];
  private nextEventId = 1;

  /**
   * Creates a fake verification repository backed by a store repository.
   *
   * @param storeRepository - Fake store records storage.
   */
  public constructor(private readonly storeRepository: InMemoryStoreRepository) {}

  /**
   * Lists verification events for a store in chronological order.
   *
   * @param storeId - Store identifier.
   * @returns Event copies.
   */
  public async findEventsByStoreId(storeId: number): Promise<StoreVerificationEventRecord[]> {
    return this.events
      .filter((event) => event.storeId === storeId)
      .sort(
        (left, right) => left.createdAt.getTime() - right.createdAt.getTime() || left.id - right.id,
      )
      .map((event) => ({ ...event }));
  }

  /**
   * Applies a verification transition with idempotent same-status behavior.
   *
   * @param data - Target status, actor, notes and timestamp.
   * @returns Updated store and change flag, or null when absent.
   */
  public async applyVerification(
    data: ApplyStoreVerificationData,
  ): Promise<ApplyStoreVerificationResult | null> {
    const existing = this.storeRepository.records.get(data.storeId);

    if (!existing) {
      return null;
    }

    if (existing.verificationStatus === data.verificationStatus) {
      return { store: { ...existing }, changed: false };
    }

    const verified = data.verificationStatus === STORE_VERIFICATION_VERIFIED;
    const updated = {
      ...existing,
      verificationStatus: data.verificationStatus,
      verifiedAt: verified ? data.now : null,
      verifiedByUserId: verified ? data.actorId : null,
      verificationNotes: data.notes,
      updatedAt: data.now,
    };
    this.storeRepository.records.set(data.storeId, updated);
    this.events.push({
      id: this.nextEventId,
      storeId: data.storeId,
      verificationStatus: data.verificationStatus,
      changedByUserId: data.actorId,
      notes: data.notes,
      createdAt: data.now,
    });
    this.nextEventId += 1;

    return { store: { ...updated }, changed: true };
  }
}
