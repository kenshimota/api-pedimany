import type { StoreRepository } from '../../src/stores/store.repository';
import {
  STORE_VERIFICATION_UNVERIFIED,
  type CreateStoreData,
  type StoreListQuery,
  type StoreListRepositoryResult,
  type StoreRecord,
  type StoreVerificationStatusName,
  type UpdateStoreData,
} from '../../src/stores/store.types';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');
const UPDATED_DATE = new Date('2026-01-02T00:00:00.000Z');

export interface SeedStoreInput {
  id?: number;
  name: string;
  address?: string | null;
  phone?: string | null;
  active?: boolean;
  verificationStatus?: StoreVerificationStatusName;
  verifiedAt?: Date | null;
  verifiedByUserId?: number | null;
  verificationNotes?: string | null;
}

/**
 * In-memory store repository used to test routes and policies without PostgreSQL.
 */
export class InMemoryStoreRepository implements StoreRepository {
  public readonly records = new Map<number, StoreRecord>();
  private nextStoreId = 1;

  /**
   * Seeds a store record directly into memory.
   *
   * @param input - Store fields to seed.
   * @returns Seeded record.
   */
  public seedStore(input: SeedStoreInput): StoreRecord {
    const id = input.id ?? this.nextStoreId;
    const verificationStatus = input.verificationStatus ?? STORE_VERIFICATION_UNVERIFIED;
    this.nextStoreId = Math.max(this.nextStoreId, id + 1);
    const record: StoreRecord = {
      id,
      name: input.name,
      address: input.address ?? null,
      phone: input.phone ?? null,
      active: input.active ?? true,
      verificationStatus,
      verifiedAt: input.verifiedAt ?? null,
      verifiedByUserId: input.verifiedByUserId ?? null,
      verificationNotes: input.verificationNotes ?? null,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.records.set(id, record);
    return { ...record };
  }

  /**
   * Persists a new store record with unverified defaults.
   *
   * @param data - Normalized store fields.
   * @returns Created record.
   */
  public async create(data: CreateStoreData): Promise<StoreRecord> {
    const record: StoreRecord = {
      id: this.nextStoreId,
      ...data,
      active: true,
      verificationStatus: STORE_VERIFICATION_UNVERIFIED,
      verifiedAt: null,
      verifiedByUserId: null,
      verificationNotes: null,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.nextStoreId += 1;
    this.records.set(record.id, record);
    return { ...record };
  }

  /**
   * Finds a record by identifier.
   *
   * @param id - Store identifier.
   * @returns Store record or null.
   */
  public async findById(id: number): Promise<StoreRecord | null> {
    const record = this.records.get(id);
    return record ? { ...record } : null;
  }

  /**
   * Applies filters, search, sorting and pagination in memory.
   *
   * @param query - Repository query filters.
   * @returns Matching rows and total count.
   */
  public async findMany(query: StoreListQuery): Promise<StoreListRepositoryResult> {
    const search = query.search?.toLowerCase();
    const filtered = [...this.records.values()]
      .filter((record) => query.active === undefined || record.active === query.active)
      .filter(
        (record) =>
          query.verificationStatus === undefined ||
          record.verificationStatus === query.verificationStatus,
      )
      .filter((record) => {
        if (!search) {
          return true;
        }
        return (
          record.name.toLowerCase().includes(search) ||
          (record.address?.toLowerCase().includes(search) ?? false) ||
          (record.phone?.toLowerCase().includes(search) ?? false)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);

    return {
      rows: filtered
        .slice(query.offset, query.offset + query.limit)
        .map((record) => ({ ...record })),
      count: filtered.length,
    };
  }

  /**
   * Updates a store record.
   *
   * @param id - Store identifier.
   * @param data - Partial fields to update.
   * @returns Updated record or null.
   */
  public async update(id: number, data: UpdateStoreData): Promise<StoreRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    const updated: StoreRecord = {
      ...existing,
      ...data,
      updatedAt: UPDATED_DATE,
    };
    this.records.set(id, updated);
    return { ...updated };
  }

  /**
   * Marks a store record inactive.
   *
   * @param id - Store identifier.
   * @returns Deactivated record or null.
   */
  public async deactivate(id: number): Promise<StoreRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    const updated: StoreRecord = {
      ...existing,
      active: false,
      updatedAt: UPDATED_DATE,
    };
    this.records.set(id, updated);
    return { ...updated };
  }
}
