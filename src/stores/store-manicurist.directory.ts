import type { StoreManicuristSummary } from './store.types';

/**
 * Directory port used to list active manicurists assigned to a store.
 *
 * Production uses `SequelizeStoreManicuristDirectory` backed by
 * `users`/`user_roles`; the fail-closed implementation remains for isolated
 * tests that do not need user data.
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
 * Legacy fail-closed store manicurist directory kept for isolated tests.
 */
export class FailClosedStoreManicuristDirectory implements StoreManicuristDirectory {
  /**
   * Returns an empty list when no directory data is wired.
   *
   * @param _storeId - Store identifier.
   * @returns Always an empty list.
   */
  public async listActiveByStore(_storeId: number): Promise<StoreManicuristSummary[]> {
    return [];
  }
}
