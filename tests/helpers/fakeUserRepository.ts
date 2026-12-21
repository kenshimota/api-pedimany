import { ROLE_ADMIN, ROLE_SUPER_ADMIN } from '../../src/auth/actor';
import { DuplicateUserEmailError, type UserRepository } from '../../src/users/user.repository';
import type {
  CreateUserData,
  LinkedClientRecord,
  UpdateUserData,
  UserListQuery,
  UserListRepositoryResult,
  UserRecord,
} from '../../src/users/user.types';
import type { ClientRecord } from '../../src/clients/client.types';
import { findInMemoryClientLinkConflicts } from './fakeUserConflicts';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');
const UPDATED_DATE = new Date('2026-01-02T00:00:00.000Z');

interface LinkEntry {
  id: number;
  clientId: number;
}

export interface SeedUserInput {
  id?: number;
  storeId?: number | null;
  fullName: string;
  email: string;
  passwordHash: string;
  active?: boolean;
  roles: string[];
  clientIds?: number[];
}

/**
 * In-memory user repository used by route and policy tests without PostgreSQL.
 */
export class InMemoryUserRepository implements UserRepository {
  public readonly records = new Map<number, UserRecord>();
  public readonly links = new Map<number, LinkEntry[]>();
  private readonly clients?: Map<number, ClientRecord>;
  private nextUserId = 1;
  private nextLinkId = 1;

  /**
   * Creates an in-memory user repository.
   *
   * @param clients - Optional client records map used to resolve links.
   */
  public constructor(clients?: Map<number, ClientRecord>) {
    this.clients = clients;
  }

  /**
   * Seeds a user record directly into memory.
   *
   * @param input - User fields to seed.
   * @returns Seeded record.
   */
  public seedUser(input: SeedUserInput): UserRecord {
    const id = input.id ?? this.nextUserId;
    this.nextUserId = Math.max(this.nextUserId, id + 1);
    const record: UserRecord = {
      id,
      storeId: input.storeId ?? null,
      fullName: input.fullName,
      email: input.email,
      passwordHash: input.passwordHash,
      active: input.active ?? true,
      roles: [...input.roles],
      clientIds: [...(input.clientIds ?? [])],
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.records.set(id, record);
    this.replaceLinks(id, record.clientIds);
    return this.clone(record);
  }

  /**
   * Persists a new user with roles and client links.
   *
   * @param data - Validated user data.
   * @returns Created record.
   */
  public async create(data: CreateUserData): Promise<UserRecord> {
    if ([...this.records.values()].some((record) => record.email === data.email)) {
      throw new DuplicateUserEmailError();
    }
    const record: UserRecord = {
      id: this.nextUserId,
      storeId: data.storeId,
      fullName: data.fullName,
      email: data.email,
      passwordHash: data.passwordHash,
      active: true,
      roles: [...data.roles],
      clientIds: [...data.clientIds],
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.nextUserId += 1;
    this.records.set(record.id, record);
    this.replaceLinks(record.id, record.clientIds);
    return this.clone(record);
  }

  /**
   * Finds a user record by identifier.
   *
   * @param id - User identifier.
   * @returns User record or null.
   */
  public async findById(id: number): Promise<UserRecord | null> {
    const record = this.records.get(id);
    return record ? this.clone(record) : null;
  }

  /**
   * Finds a user by email for authentication.
   *
   * @param email - Normalized email.
   * @returns User record or null.
   */
  public async findAuthByEmail(email: string): Promise<UserRecord | null> {
    const record = [...this.records.values()].find((candidate) => candidate.email === email);
    return record ? this.clone(record) : null;
  }

  /**
   * Lists users applying in-memory admin filters and pagination.
   *
   * @param query - Repository query filters.
   * @returns Matching rows and total count.
   */
  public async findMany(query: UserListQuery): Promise<UserListRepositoryResult> {
    const search = query.search?.toLowerCase();
    const filtered = [...this.records.values()]
      .filter((record) => query.active === undefined || record.active === query.active)
      .filter((record) => query.storeId === undefined || record.storeId === query.storeId)
      .filter((record) => !query.role || record.roles.includes(query.role))
      .filter((record) => !query.excludeSuperAdmin || !record.roles.includes(ROLE_SUPER_ADMIN))
      .filter((record) => {
        if (!search) {
          return true;
        }
        return (
          record.fullName.toLowerCase().includes(search) ||
          record.email.toLowerCase().includes(search)
        );
      })
      .sort((left, right) => left.fullName.localeCompare(right.fullName) || left.id - right.id);

    return {
      rows: filtered.slice(query.offset, query.offset + query.limit).map((r) => this.clone(r)),
      count: filtered.length,
    };
  }

  /**
   * Updates a user and optionally replaces roles and client links.
   *
   * @param id - User identifier.
   * @param data - Partial update data.
   * @returns Updated record or null.
   */
  public async update(id: number, data: UpdateUserData): Promise<UserRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }
    if (
      data.email !== undefined &&
      [...this.records.values()].some((record) => record.id !== id && record.email === data.email)
    ) {
      throw new DuplicateUserEmailError();
    }

    const updated: UserRecord = {
      ...existing,
      storeId: data.storeId !== undefined ? data.storeId : existing.storeId,
      fullName: data.fullName ?? existing.fullName,
      email: data.email ?? existing.email,
      passwordHash: data.passwordHash ?? existing.passwordHash,
      roles: data.roles ? [...data.roles] : [...existing.roles],
      clientIds: data.clientIds ? [...data.clientIds] : [...existing.clientIds],
      updatedAt: UPDATED_DATE,
    };
    this.records.set(id, updated);
    if (data.clientIds !== undefined) {
      this.replaceLinks(id, data.clientIds);
    }
    return this.clone(updated);
  }

  /**
   * Marks a user inactive.
   *
   * @param id - User identifier.
   * @returns Deactivated record or null.
   */
  public async deactivate(id: number): Promise<UserRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }
    const updated: UserRecord = { ...existing, active: false, updatedAt: UPDATED_DATE };
    this.records.set(id, updated);
    return this.clone(updated);
  }

  /**
   * Lists linked client records for a user.
   *
   * @param userId - User identifier.
   * @returns Linked client records without notes.
   */
  public async listLinkedClients(userId: number): Promise<LinkedClientRecord[]> {
    const links = this.links.get(userId) ?? [];
    return links.map((link) => {
      const client = this.clients?.get(link.clientId);

      if (!client) {
        throw new Error(`Missing fake client ${link.clientId}`);
      }

      return {
        id: link.id,
        clientId: client.id,
        storeId: client.storeId,
        fullName: client.fullName,
        email: client.email,
        phone: client.phone,
        active: client.active,
      };
    });
  }

  /**
   * Counts active users holding the admin role.
   *
   * @returns Active admin count.
   */
  public async countActiveAdmins(): Promise<number> {
    return [...this.records.values()].filter(
      (record) => record.active && record.roles.includes(ROLE_ADMIN),
    ).length;
  }

  /**
   * Finds client identifiers actively linked to other users.
   *
   * @param clientIds - Candidate client identifiers.
   * @param excludeUserId - Optional user identifier excluded from the check.
   * @returns Conflicting client identifiers linked to active users.
   */
  public async findActiveClientLinkConflicts(
    clientIds: readonly number[],
    excludeUserId?: number,
  ): Promise<number[]> {
    return findInMemoryClientLinkConflicts(this.records, this.links, clientIds, excludeUserId);
  }

  /**
   * Replaces stored link ids for a user.
   *
   * @param userId - User identifier.
   * @param clientIds - Linked client identifiers.
   */
  private replaceLinks(userId: number, clientIds: readonly number[]): void {
    this.links.set(
      userId,
      clientIds.map((clientId) => ({ id: this.nextLinkId++, clientId })),
    );
  }

  /**
   * Deep-copies a user record and its arrays.
   *
   * @param record - Record to copy.
   * @returns Copied record.
   */
  private clone(record: UserRecord): UserRecord {
    return {
      ...record,
      roles: [...record.roles],
      clientIds: [...record.clientIds],
    };
  }
}
