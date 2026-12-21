import type { ManicuristDirectory } from '../../src/appointments/manicurist.directory';

/**
 * In-memory manicurist directory used by tests.
 */
export class InMemoryManicuristDirectory implements ManicuristDirectory {
  private readonly entries = new Set<string>();

  /**
   * Registers a manicurist as assigned to a store.
   *
   * @param userId - Manicurist user identifier.
   * @param storeId - Store identifier.
   */
  public register(userId: number, storeId: number): void {
    this.entries.add(`${userId}:${storeId}`);
  }

  /**
   * Checks whether a registered manicurist belongs to a store.
   *
   * @param userId - Candidate manicurist identifier.
   * @param storeId - Store identifier.
   * @returns True when registered.
   */
  public async isManicuristInStore(userId: number, storeId: number): Promise<boolean> {
    return this.entries.has(`${userId}:${storeId}`);
  }
}
