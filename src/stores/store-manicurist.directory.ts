import type { StoreManicuristSummary } from './store.types';

/**
 * Directory port used to list active manicurists assigned to a store.
 *
 * The `users` and `user_roles` tables are delivered by issue #6. Until then
 * production uses the fail-closed implementation returning an empty list.
 */
export interface StoreManicuristDirectory {
  /**
   * Lists active manicurists assigned to a store.
   *
   * @param storeId - Store identifier.
   * @returns Active manicurist summaries for that store only.
   */
  listActiveByStore(storeId: number): Promise<StoreManicuristSummary[]>;
}

/**
 * Fail-closed store manicurist directory used until issue #6 creates
 * `users` and `user_roles`.
 */
export class FailClosedStoreManicuristDirectory implements StoreManicuristDirectory {
  /**
   * Returns no manicurists until the real user tables exist.
   *
   * @param _storeId - Store identifier.
   * @returns Always an empty list.
   */
  public async listActiveByStore(_storeId: number): Promise<StoreManicuristSummary[]> {
    return [];
  }
}
