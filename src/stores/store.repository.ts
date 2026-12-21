import type {
  CreateStoreData,
  StoreListQuery,
  StoreListRepositoryResult,
  StoreRecord,
  UpdateStoreData,
} from './store.types';

export interface StoreRepository {
  /**
   * Persists a new store record.
   *
   * @param data - Normalized store fields.
   * @returns Created store record.
   */
  create(data: CreateStoreData): Promise<StoreRecord>;

  /**
   * Finds a store by primary key.
   *
   * @param id - Store identifier.
   * @returns Store record or null when absent.
   */
  findById(id: number): Promise<StoreRecord | null>;

  /**
   * Lists stores matching filters and pagination.
   *
   * @param query - Search, active and pagination filters.
   * @returns Matching rows and total count.
   */
  findMany(query: StoreListQuery): Promise<StoreListRepositoryResult>;

  /**
   * Updates an existing store record.
   *
   * @param id - Store identifier.
   * @param data - Normalized partial fields.
   * @returns Updated record or null when absent.
   */
  update(id: number, data: UpdateStoreData): Promise<StoreRecord | null>;

  /**
   * Marks a store record as inactive.
   *
   * @param id - Store identifier.
   * @returns Deactivated record or null when absent.
   */
  deactivate(id: number): Promise<StoreRecord | null>;
}
