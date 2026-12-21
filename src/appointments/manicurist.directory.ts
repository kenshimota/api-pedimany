/**
 * Directory port used to validate that a user identifier is an active
 * manicurist assigned to the requested store.
 */
export interface ManicuristDirectory {
  /**
   * Checks whether a user is a manicurist assigned to a store.
   *
   * @param userId - Candidate manicurist user identifier.
   * @param storeId - Store of the appointment.
   * @returns True when the user is a manicurist of that store.
   */
  isManicuristInStore(userId: number, storeId: number): Promise<boolean>;
}

/**
 * Fail-closed manicurist directory used until issue #6 creates `users` and
 * `user_roles`.
 *
 * Every lookup returns false so invalid manicurists are never accepted.
 * Issue #6 must replace this implementation with a real directory querying
 * `users` (role `manicurist` and `users.store_id = storeId`).
 */
export class FailClosedManicuristDirectory implements ManicuristDirectory {
  /**
   * Rejects every manicurist lookup.
   *
   * @param _userId - Candidate manicurist user identifier.
   * @param _storeId - Store of the appointment.
   * @returns Always false.
   */
  public async isManicuristInStore(_userId: number, _storeId: number): Promise<boolean> {
    return false;
  }
}
