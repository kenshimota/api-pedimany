import {
  DuplicateServiceNameError,
  InvalidServiceCategoryError,
  InvalidServiceStoreError,
  type ServiceRepository,
} from '../../src/catalog/service.repository';
import type {
  CreateServiceData,
  ServiceListQuery,
  ServiceListRepositoryResult,
  ServiceRecord,
  UpdateServiceData,
} from '../../src/catalog/service.types';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');
const UPDATED_DATE = new Date('2026-01-02T00:00:00.000Z');

export interface SeedServiceInput {
  id?: number;
  storeId: number;
  categoryId: number;
  name: string;
  description?: string | null;
  priceCents: number;
  durationMinutes: number;
  active?: boolean;
}

/**
 * In-memory service repository used to test routes without PostgreSQL.
 */
export class InMemoryServiceRepository implements ServiceRepository {
  public readonly records = new Map<number, ServiceRecord>();
  public readonly knownStores = new Set<number>([1, 2]);
  public readonly knownCategories = new Set<number>([1, 2]);
  private nextServiceId = 1;

  /**
   * Registers a store identifier as existing for FK validation tests.
   *
   * @param id - Store identifier.
   */
  public registerStore(id: number): void {
    this.knownStores.add(id);
  }

  /**
   * Registers a category identifier as existing for FK validation tests.
   *
   * @param id - Category identifier.
   */
  public registerCategory(id: number): void {
    this.knownCategories.add(id);
  }

  /**
   * Seeds a service record directly into memory.
   *
   * @param input - Service fields to seed.
   * @returns Seeded record.
   */
  public seedService(input: SeedServiceInput): ServiceRecord {
    const id = input.id ?? this.nextServiceId;
    this.nextServiceId = Math.max(this.nextServiceId, id + 1);
    const record: ServiceRecord = {
      id,
      storeId: input.storeId,
      categoryId: input.categoryId,
      name: input.name,
      description: input.description ?? null,
      priceCents: input.priceCents,
      durationMinutes: input.durationMinutes,
      active: input.active ?? true,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.records.set(id, record);
    return { ...record };
  }

  /**
   * Persists a new service after checking references and name uniqueness.
   *
   * @param data - Normalized service fields.
   * @returns Created record.
   */
  public async create(data: CreateServiceData): Promise<ServiceRecord> {
    this.assertReferences(data.storeId, data.categoryId);
    this.assertNoDuplicateName(data.storeId, data.name);
    const record: ServiceRecord = {
      id: this.nextServiceId,
      ...data,
      active: true,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.nextServiceId += 1;
    this.records.set(record.id, record);
    return { ...record };
  }

  /**
   * Finds a record by identifier.
   *
   * @param id - Service identifier.
   * @returns Service record or null.
   */
  public async findById(id: number): Promise<ServiceRecord | null> {
    const record = this.records.get(id);
    return record ? { ...record } : null;
  }

  /**
   * Applies filters, search, sorting and pagination in memory.
   *
   * @param query - Repository query filters.
   * @returns Matching rows and total count.
   */
  public async findMany(query: ServiceListQuery): Promise<ServiceListRepositoryResult> {
    const search = query.search?.toLowerCase();
    const filtered = [...this.records.values()]
      .filter((record) => query.storeId === undefined || record.storeId === query.storeId)
      .filter((record) => query.categoryId === undefined || record.categoryId === query.categoryId)
      .filter((record) => query.active === undefined || record.active === query.active)
      .filter((record) => {
        if (!search) {
          return true;
        }
        const nameMatch = record.name.toLowerCase().includes(search);
        const descriptionMatch = record.description?.toLowerCase().includes(search) ?? false;
        return nameMatch || descriptionMatch;
      })
      .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);

    return {
      rows: filtered
        .slice(query.offset, query.offset + query.limit)
        .map((record) => ({ ...record })),
      count: filtered.length,
    };
  }

  /**
   * Lists all active services belonging to a store.
   *
   * @param storeId - Store identifier.
   * @returns Active services ordered by name and identifier.
   */
  public async findActiveByStore(storeId: number): Promise<ServiceRecord[]> {
    return [...this.records.values()]
      .filter((record) => record.storeId === storeId && record.active)
      .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id)
      .map((record) => ({ ...record }));
  }

  /**
   * Updates a service after checking references and name uniqueness.
   *
   * @param id - Service identifier.
   * @param data - Partial fields to update.
   * @returns Updated record or null.
   */
  public async update(id: number, data: UpdateServiceData): Promise<ServiceRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    const nextStoreId = data.storeId ?? existing.storeId;
    const nextCategoryId = data.categoryId ?? existing.categoryId;
    const nextName = data.name ?? existing.name;
    this.assertReferences(nextStoreId, nextCategoryId);
    this.assertNoDuplicateName(nextStoreId, nextName, id);

    const updated: ServiceRecord = {
      ...existing,
      ...data,
      updatedAt: UPDATED_DATE,
    };
    this.records.set(id, updated);
    return { ...updated };
  }

  /**
   * Marks a service record inactive.
   *
   * @param id - Service identifier.
   * @returns Deactivated record or null.
   */
  public async deactivate(id: number): Promise<ServiceRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    const updated: ServiceRecord = {
      ...existing,
      active: false,
      updatedAt: UPDATED_DATE,
    };
    this.records.set(id, updated);
    return { ...updated };
  }

  /**
   * Throws when a store or category reference does not exist.
   *
   * @param storeId - Candidate store identifier.
   * @param categoryId - Candidate category identifier.
   */
  private assertReferences(storeId: number, categoryId: number): void {
    if (!this.knownStores.has(storeId)) {
      throw new InvalidServiceStoreError();
    }

    if (!this.knownCategories.has(categoryId)) {
      throw new InvalidServiceCategoryError();
    }
  }

  /**
   * Throws a duplicate error when a service name collides inside a store.
   *
   * @param storeId - Candidate store scope.
   * @param name - Candidate service name.
   * @param excludedId - Record ignored during updates.
   */
  private assertNoDuplicateName(storeId: number, name: string, excludedId?: number): void {
    const duplicate = [...this.records.values()].some(
      (record) => record.storeId === storeId && record.name === name && record.id !== excludedId,
    );

    if (duplicate) {
      throw new DuplicateServiceNameError();
    }
  }
}
