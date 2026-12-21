import type { ModelStatic } from 'sequelize';
import type { UserSession } from '../models/user-session.model';
import type { CreateSessionData, SessionRecord, SessionRepository } from './session.repository';

export interface SequelizeSessionRepositoryModels {
  UserSession: ModelStatic<UserSession>;
}

/**
 * Converts a Sequelize session instance into a plain session record.
 *
 * @param instance - Persisted session instance.
 * @returns Plain session record.
 */
function toSessionRecord(instance: UserSession): SessionRecord {
  return {
    id: instance.id,
    userId: instance.userId,
    tokenHash: instance.tokenHash,
    expiresAt: instance.expiresAt,
    revokedAt: instance.revokedAt,
    createdAt: instance.createdAt,
  };
}

/**
 * Sequelize implementation of the opaque token session repository.
 */
export class SequelizeSessionRepository implements SessionRepository {
  /**
   * Creates a session repository backed by the user_sessions model.
   *
   * @param models - Session model.
   */
  public constructor(private readonly models: SequelizeSessionRepositoryModels) {}

  /**
   * Persists a new opaque token session.
   *
   * @param data - User, token hash and expiration instant.
   * @returns Created session record.
   */
  public async create(data: CreateSessionData): Promise<SessionRecord> {
    const created = await this.models.UserSession.create({
      userId: data.userId,
      tokenHash: data.tokenHash,
      expiresAt: data.expiresAt,
      revokedAt: null,
    });
    return toSessionRecord(created);
  }

  /**
   * Finds a session by token hash.
   *
   * @param tokenHash - SHA-256 hash of the bearer token.
   * @returns Session record or null when absent.
   */
  public async findByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const session = await this.models.UserSession.findOne({ where: { tokenHash } });
    return session ? toSessionRecord(session) : null;
  }

  /**
   * Revokes an active session by identifier.
   *
   * @param id - Session identifier.
   * @param revokedAt - Revocation instant.
   * @returns True when an active session was revoked.
   */
  public async revokeById(id: number, revokedAt: Date): Promise<boolean> {
    const [affected] = await this.models.UserSession.update(
      { revokedAt },
      { where: { id, revokedAt: null } },
    );
    return affected > 0;
  }

  /**
   * Revokes every active session belonging to a user.
   *
   * @param userId - User identifier.
   * @param revokedAt - Revocation instant.
   */
  public async revokeAllForUser(userId: number, revokedAt: Date): Promise<void> {
    await this.models.UserSession.update({ revokedAt }, { where: { userId, revokedAt: null } });
  }
}
