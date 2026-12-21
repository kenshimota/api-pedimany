import type {
  CreateServiceCategoryData,
  ServiceCategoryListQuery,
  ServiceCategoryListRepositoryResult,
  ServiceCategoryRecord,
  UpdateServiceCategoryData,
} from './category.types';

/**
 * Domain error raised when a category name is already in use.
 */
export class DuplicateServiceCategoryNameError extends Error {
  /**
   * Creates a duplicate category name error.
   */
  constructor() {
    super('Duplicate service category name');
    this.name = 'DuplicateServiceCategoryNameError';
  }
}

export interface ServiceCategoryRepository {
  /**
   * Persists a new service category.
   *
   * @param data - Normalized category fields.
   * @returns Created category record.
   */
  create(data: CreateServiceCategoryData): Promise<ServiceCategoryRecord>;

  /**
   * Finds a service category by primary key.
   *
   * @param id - Category identifier.
   * @returns Category record or null when absent.
   */
  findById(id: number): Promise<ServiceCategoryRecord | null>;

  /**
   * Lists categories matching filters and pagination.
   *
   * @param query - Search, active and pagination filters.
   * @returns Matching rows and total count.
   */
  findMany(query: ServiceCategoryListQuery): Promise<ServiceCategoryListRepositoryResult>;

  /**
   * Updates an existing service category.
   *
   * @param id - Category identifier.
   * @param data - Normalized partial fields.
   * @returns Updated record or null when absent.
   */
  update(id: number, data: UpdateServiceCategoryData): Promise<ServiceCategoryRecord | null>;

  /**
   * Marks a category as inactive.
   *
   * @param id - Category identifier.
   * @returns Deactivated record or null when absent.
   */
  deactivate(id: number): Promise<ServiceCategoryRecord | null>;
}
