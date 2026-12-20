import {
  DuplicateClientFieldError,
  type ClientRepository,
  type DuplicateClientField,
} from '../../src/clients/client.repository';
import type {
  ClientListQuery,
  ClientListRepositoryResult,
  ClientRecord,
  ClientUserLink,
  CreateClientData,
  UpdateClientData,
} from '../../src/clients/client.types';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');

export interface SeedClientInput {
  id?: number;
  storeId: number;
  fullName: string;
  phone: string;
  email?: string | null;
  notes?: string | null;
  active?: boolean;
}

/**
 * In-memory client repository used to test routes and policies without PostgreSQL.
 */
export class InMemoryClientRepository implements ClientRepository {
  public readonly records = new Map<number, ClientRecord>();
  public readonly links = new Map<number, ClientUserLink[]>();
  private nextClientId = 1;
  private nextLinkId = 1;

  /**
   * Seeds a client record directly into memory.
   *
   * @param input - Client fields to seed.
   * @returns Seeded record.
   */
  public seedClient(input: SeedClientInput): ClientRecord {
    const id = input.id ?? this.nextClientId;
    this.nextClientId = Math.max(this.nextClientId, id + 1);
    const record: ClientRecord = {
      id,
      storeId: input.storeId,
      fullName: input.fullName,
      phone: input.phone,
      email: input.email ?? null,
      notes: input.notes ?? null,
      active: input.active ?? true,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.records.set(id, record);
    return { ...record };
  }

  /**
   * Seeds a user link for a client.
   *
   * @param clientId - Client identifier.
   * @param userId - User identifier.
   * @returns Created link.
   */
  public seedLink(clientId: number, userId: number): ClientUserLink {
    const link = { id: this.nextLinkId, userId };
    this.nextLinkId += 1;
    const current = this.links.get(clientId) ?? [];
    current.push(link);
    this.links.set(clientId, current);
    return { ...link };
  }

  /**
   * Persists a new client after checking store-level duplicates.
   *
   * @param data - Normalized client fields.
   * @returns Created record.
   */
  public async create(data: CreateClientData): Promise<ClientRecord> {
    this.assertNoDuplicate(data.storeId, data.phone, data.email);
    const record: ClientRecord = {
      id: this.nextClientId,
      ...data,
      active: true,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.nextClientId += 1;
    this.records.set(record.id, record);
    return { ...record };
  }

  /**
   * Finds a record by identifier.
   *
   * @param id - Client identifier.
   * @returns Client record or null.
   */
  public async findById(id: number): Promise<ClientRecord | null> {
    const record = this.records.get(id);
    return record ? { ...record } : null;
  }

  /**
   * Applies filters, search, sorting and pagination in memory.
   *
   * @param query - Repository query filters.
   * @returns Matching rows and total count.
   */
  public async findMany(query: ClientListQuery): Promise<ClientListRepositoryResult> {
    const search = query.search?.toLowerCase();
    const normalizedSearch = query.search?.replace(/[\s().-]/g, '');
    const { storeId, ids } = query;
    const hasUnionScope = query.unionScope === true && storeId !== undefined && ids !== undefined;
    const filtered = [...this.records.values()]
      .filter((record) =>
        hasUnionScope
          ? record.storeId === storeId || ids.includes(record.id)
          : (storeId === undefined || record.storeId === storeId) &&
            (!ids || ids.includes(record.id)),
      )
      .filter((record) => query.active === undefined || record.active === query.active)
      .filter((record) => {
        if (!search) {
          return true;
        }
        const nameMatch = record.fullName.toLowerCase().includes(search);
        const phoneMatch = record.phone.toLowerCase().includes(search);
        const normalizedPhoneMatch =
          !!normalizedSearch && /^\+?\d+$/.test(normalizedSearch)
            ? record.phone.includes(normalizedSearch)
            : false;
        return nameMatch || phoneMatch || normalizedPhoneMatch;
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName) || a.id - b.id);

    return {
      rows: filtered
        .slice(query.offset, query.offset + query.limit)
        .map((record) => ({ ...record })),
      count: filtered.length,
    };
  }

  /**
   * Updates a client after checking store-level duplicates.
   *
   * @param id - Client identifier.
   * @param data - Partial fields to update.
   * @returns Updated record or null.
   */
  public async update(id: number, data: UpdateClientData): Promise<ClientRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    if (data.phone !== undefined || data.email !== undefined) {
      this.assertNoDuplicate(
        existing.storeId,
        data.phone ?? existing.phone,
        data.email === undefined ? existing.email : data.email,
        id,
      );
    }

    const updated: ClientRecord = {
      ...existing,
      ...data,
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    };
    this.records.set(id, updated);
    return { ...updated };
  }

  /**
   * Marks a client record inactive.
   *
   * @param id - Client identifier.
   * @returns Deactivated record or null.
   */
  public async deactivate(id: number): Promise<ClientRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    const updated: ClientRecord = {
      ...existing,
      active: false,
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    };
    this.records.set(id, updated);
    return { ...updated };
  }

  /**
   * Returns a copy of the links registered for a client.
   *
   * @param clientId - Client identifier.
   * @returns Linked user references.
   */
  public async listUserLinks(clientId: number): Promise<ClientUserLink[]> {
    return (this.links.get(clientId) ?? []).map((link) => ({ ...link }));
  }

  /**
   * Throws a duplicate field error when contact data collides in a store.
   *
   * @param storeId - Store scope.
   * @param phone - Candidate phone.
   * @param email - Candidate email or null.
   * @param excludedId - Record ignored during updates.
   */
  private assertNoDuplicate(
    storeId: number,
    phone: string,
    email: string | null,
    excludedId?: number,
  ): void {
    const duplicates = [...this.records.values()].filter(
      (record) => record.storeId === storeId && record.id !== excludedId,
    );

    if (duplicates.some((record) => record.phone === phone)) {
      throw new DuplicateClientFieldError('phone');
    }

    if (email !== null && duplicates.some((record) => record.email === email)) {
      throw new DuplicateClientFieldError('email');
    }
  }
}

export type { DuplicateClientField };
