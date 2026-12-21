import type { UserRecord } from '../../src/users/user.types';

/**
 * Finds client identifiers actively linked to other users in memory.
 *
 * @param records - Users by identifier.
 * @param links - User client link entries by user identifier.
 * @param clientIds - Candidate client identifiers.
 * @param excludeUserId - Optional user identifier excluded from the check.
 * @returns Conflicting client identifiers linked to active users.
 */
export function findInMemoryClientLinkConflicts(
  records: ReadonlyMap<number, UserRecord>,
  links: ReadonlyMap<number, readonly { clientId: number }[]>,
  clientIds: readonly number[],
  excludeUserId?: number,
): number[] {
  const candidates = new Set(clientIds);
  const conflicts = new Set<number>();

  for (const [userId, entries] of links) {
    if (userId === excludeUserId) {
      continue;
    }
    const user = records.get(userId);
    if (!user || !user.active) {
      continue;
    }
    for (const entry of entries) {
      if (candidates.has(entry.clientId)) {
        conflicts.add(entry.clientId);
      }
    }
  }

  return [...conflicts].sort((left, right) => left - right);
}
