import type { StoreManicuristDirectory } from '../../src/stores/store-manicurist.directory';
import type { StoreManicuristSummary } from '../../src/stores/store.types';

/**
 * In-memory store manicurist directory used by tests.
 */
export class InMemoryStoreManicuristDirectory implements StoreManicuristDirectory {
  private readonly entries: Array<{ storeId: number; summary: StoreManicuristSummary }> = [];

  /**
   * Registers a manicurist assigned to a store.
   *
   * @param storeId - Store identifier.
   * @param summary - Manicurist summary.
   */
  public register(storeId: number, summary: StoreManicuristSummary): void {
    this.entries.push({ storeId, summary: { ...summary } });
  }

  /**
   * Lists registered manicurists for a store.
   *
   * @param storeId - Store identifier.
   * @returns Copies of the store manicurist summaries.
   */
  public async listActiveByStore(storeId: number): Promise<StoreManicuristSummary[]> {
    return this.entries
      .filter((entry) => entry.storeId === storeId)
      .map((entry) => ({ ...entry.summary }));
  }
}
