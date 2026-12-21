import type {
  CreateSessionData,
  SessionRecord,
  SessionRepository,
} from '../../src/auth/session.repository';

/**
 * In-memory session repository used by authentication tests.
 */
export class InMemorySessionRepository implements SessionRepository {
  public readonly records = new Map<number, SessionRecord>();
  private nextId = 1;

  /**
   * Persists a session in memory.
   *
   * @param data - User, token hash and expiration instant.
   * @returns Created session record.
   */
  public async create(data: CreateSessionData): Promise<SessionRecord> {
    const record: SessionRecord = {
      id: this.nextId,
      userId: data.userId,
      tokenHash: data.tokenHash,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.nextId += 1;
    this.records.set(record.id, record);
    return { ...record };
  }

  /**
   * Finds a session by token hash.
   *
   * @param tokenHash - SHA-256 token hash.
   * @returns Session record or null.
   */
  public async findByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const record = [...this.records.values()].find((item) => item.tokenHash === tokenHash);
    return record ? { ...record } : null;
  }

  /**
   * Revokes an active session by identifier.
   *
   * @param id - Session identifier.
   * @param revokedAt - Revocation instant.
   * @returns True when an active session was revoked.
   */
  public async revokeById(id: number, revokedAt: Date): Promise<boolean> {
    const record = this.records.get(id);

    if (!record || record.revokedAt !== null) {
      return false;
    }

    record.revokedAt = revokedAt;
    return true;
  }

  /**
   * Revokes every active session for a user.
   *
   * @param userId - User identifier.
   * @param revokedAt - Revocation instant.
   */
  public async revokeAllForUser(userId: number, revokedAt: Date): Promise<void> {
    for (const record of this.records.values()) {
      if (record.userId === userId && record.revokedAt === null) {
        record.revokedAt = revokedAt;
      }
    }
  }
}
