import {
  DuplicateServiceCategoryNameError,
  type ServiceCategoryRepository,
} from '../../src/catalog/category.repository';
import type {
  CreateServiceCategoryData,
  ServiceCategoryListQuery,
  ServiceCategoryListRepositoryResult,
  ServiceCategoryRecord,
  UpdateServiceCategoryData,
} from '../../src/catalog/category.types';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');
const UPDATED_DATE = new Date('2026-01-02T00:00:00.000Z');

export interface SeedServiceCategoryInput {
  id?: number;
  name: string;
  active?: boolean;
}

/**
 * In-memory service category repository used to test routes without PostgreSQL.
 */
export class InMemoryServiceCategoryRepository implements ServiceCategoryRepository {
  public readonly records = new Map<number, ServiceCategoryRecord>();
  private nextCategoryId = 1;

  /**
   * Seeds a category record directly into memory.
   *
   * @param input - Category fields to seed.
   * @returns Seeded record.
   */
  public seedCategory(input: SeedServiceCategoryInput): ServiceCategoryRecord {
    const id = input.id ?? this.nextCategoryId;
    this.nextCategoryId = Math.max(this.nextCategoryId, id + 1);
    const record: ServiceCategoryRecord = {
      id,
      name: input.name,
      active: input.active ?? true,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.records.set(id, record);
    return { ...record };
  }

  /**
   * Persists a new category after checking name uniqueness.
   *
   * @param data - Normalized category fields.
   * @returns Created record.
   */
  public async create(data: CreateServiceCategoryData): Promise<ServiceCategoryRecord> {
    this.assertNoDuplicateName(data.name);
    const record: ServiceCategoryRecord = {
      id: this.nextCategoryId,
      name: data.name,
      active: true,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.nextCategoryId += 1;
    this.records.set(record.id, record);
    return { ...record };
  }

  /**
   * Finds a record by identifier.
   *
   * @param id - Category identifier.
   * @returns Category record or null.
   */
  public async findById(id: number): Promise<ServiceCategoryRecord | null> {
    const record = this.records.get(id);
    return record ? { ...record } : null;
  }

  /**
   * Applies filters, search, sorting and pagination in memory.
   *
   * @param query - Repository query filters.
   * @returns Matching rows and total count.
   */
  public async findMany(
    query: ServiceCategoryListQuery,
  ): Promise<ServiceCategoryListRepositoryResult> {
    const search = query.search?.toLowerCase();
    const filtered = [...this.records.values()]
      .filter((record) => query.active === undefined || record.active === query.active)
      .filter((record) => !search || record.name.toLowerCase().includes(search))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);

    return {
      rows: filtered
        .slice(query.offset, query.offset + query.limit)
        .map((record) => ({ ...record })),
      count: filtered.length,
    };
  }

  /**
   * Updates a category after checking name uniqueness.
   *
   * @param id - Category identifier.
   * @param data - Partial fields to update.
   * @returns Updated record or null.
   */
  public async update(
    id: number,
    data: UpdateServiceCategoryData,
  ): Promise<ServiceCategoryRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    if (data.name !== undefined) {
      this.assertNoDuplicateName(data.name, id);
    }

    const updated: ServiceCategoryRecord = {
      ...existing,
      ...data,
      updatedAt: UPDATED_DATE,
    };
    this.records.set(id, updated);
    return { ...updated };
  }

  /**
   * Marks a category record inactive.
   *
   * @param id - Category identifier.
   * @returns Deactivated record or null.
   */
  public async deactivate(id: number): Promise<ServiceCategoryRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    const updated: ServiceCategoryRecord = {
      ...existing,
      active: false,
      updatedAt: UPDATED_DATE,
    };
    this.records.set(id, updated);
    return { ...updated };
  }

  /**
   * Throws a duplicate error when a category name collides.
   *
   * @param name - Candidate category name.
   * @param excludedId - Record ignored during updates.
   */
  private assertNoDuplicateName(name: string, excludedId?: number): void {
    const duplicate = [...this.records.values()].some(
      (record) => record.name === name && record.id !== excludedId,
    );

    if (duplicate) {
      throw new DuplicateServiceCategoryNameError();
    }
  }
}
