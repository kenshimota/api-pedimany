import type {
  CreateServiceData,
  ServiceListQuery,
  ServiceListRepositoryResult,
  ServiceRecord,
  UpdateServiceData,
} from './service.types';

/**
 * Domain error raised when a service name is already used in a store.
 */
export class DuplicateServiceNameError extends Error {
  /**
   * Creates a duplicate service name error.
   */
  constructor() {
    super('Duplicate service name');
    this.name = 'DuplicateServiceNameError';
  }
}

/**
 * Domain error raised when a service references a store that does not exist.
 */
export class InvalidServiceStoreError extends Error {
  /**
   * Creates an invalid store reference error.
   */
  constructor() {
    super('Service store does not exist');
    this.name = 'InvalidServiceStoreError';
  }
}

/**
 * Domain error raised when a service references a category that does not exist.
 */
export class InvalidServiceCategoryError extends Error {
  /**
   * Creates an invalid category reference error.
   */
  constructor() {
    super('Service category does not exist');
    this.name = 'InvalidServiceCategoryError';
  }
}

export interface ServiceRepository {
  /**
   * Persists a new service.
   *
   * @param data - Normalized service fields.
   * @returns Created service record.
   */
  create(data: CreateServiceData): Promise<ServiceRecord>;

  /**
   * Finds a service by primary key.
   *
   * @param id - Service identifier.
   * @returns Service record or null when absent.
   */
  findById(id: number): Promise<ServiceRecord | null>;

  /**
   * Lists services matching filters and pagination.
   *
   * @param query - Store, category, search, active and pagination filters.
   * @returns Matching rows and total count.
   */
  findMany(query: ServiceListQuery): Promise<ServiceListRepositoryResult>;

  /**
   * Lists all active services belonging to a store.
   *
   * @param storeId - Store identifier.
   * @returns Active services ordered by name and identifier.
   */
  findActiveByStore(storeId: number): Promise<ServiceRecord[]>;

  /**
   * Updates an existing service.
   *
   * @param id - Service identifier.
   * @param data - Normalized partial fields.
   * @returns Updated record or null when absent.
   */
  update(id: number, data: UpdateServiceData): Promise<ServiceRecord | null>;

  /**
   * Marks a service as inactive.
   *
   * @param id - Service identifier.
   * @returns Deactivated record or null when absent.
   */
  deactivate(id: number): Promise<ServiceRecord | null>;
}
