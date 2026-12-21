export interface SessionRecord {
  id: number;
  userId: number;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface CreateSessionData {
  userId: number;
  tokenHash: string;
  expiresAt: Date;
}

export interface SessionRepository {
  /**
   * Persists a new opaque token session.
   *
   * @param data - User, token hash and expiration instant.
   * @returns Created session record.
   */
  create(data: CreateSessionData): Promise<SessionRecord>;

  /**
   * Finds a session by token hash.
   *
   * @param tokenHash - SHA-256 hash of the bearer token.
   * @returns Session record or null when absent.
   */
  findByTokenHash(tokenHash: string): Promise<SessionRecord | null>;

  /**
   * Revokes a session by identifier.
   *
   * @param id - Session identifier.
   * @param revokedAt - Revocation instant.
   * @returns True when an active session was revoked.
   */
  revokeById(id: number, revokedAt: Date): Promise<boolean>;

  /**
   * Revokes every active session belonging to a user.
   *
   * @param userId - User identifier.
   * @param revokedAt - Revocation instant.
   */
  revokeAllForUser(userId: number, revokedAt: Date): Promise<void>;
}
