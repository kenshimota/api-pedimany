import { UniqueConstraintError, type ModelStatic } from 'sequelize';
import type { ServiceCategory } from '../models/service-category.model';
import {
  DuplicateServiceCategoryNameError,
  type ServiceCategoryRepository,
} from './category.repository';
import type {
  CreateServiceCategoryData,
  ServiceCategoryListQuery,
  ServiceCategoryListRepositoryResult,
  ServiceCategoryRecord,
  UpdateServiceCategoryData,
} from './category.types';
import { buildCategoryListWhere } from './sequelize.category.filters';

export interface SequelizeServiceCategoryRepositoryModels {
  ServiceCategory: ModelStatic<ServiceCategory>;
}

/**
 * Converts a Sequelize category instance into a plain API record.
 *
 * @param instance - Persisted Sequelize category instance.
 * @returns Plain category record.
 */
function toCategoryRecord(instance: ServiceCategory): ServiceCategoryRecord {
  return {
    id: instance.id,
    name: instance.name,
    active: instance.active,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Converts Sequelize constraint violations into domain errors.
 *
 * @param error - Error thrown by a repository write.
 * @throws DuplicateServiceCategoryNameError when the name unique constraint is hit.
 */
function rethrowMappedError(error: unknown): never {
  if (error instanceof UniqueConstraintError) {
    throw new DuplicateServiceCategoryNameError();
  }

  throw error;
}

/**
 * Sequelize implementation of the service category repository.
 */
export class SequelizeServiceCategoryRepository implements ServiceCategoryRepository {
  /**
   * Creates a repository backed by Sequelize models.
   *
   * @param models - Service category model.
   */
  public constructor(private readonly models: SequelizeServiceCategoryRepositoryModels) {}

  /**
   * Persists a new service category.
   *
   * @param data - Normalized category fields.
   * @returns Created category record.
   */
  public async create(data: CreateServiceCategoryData): Promise<ServiceCategoryRecord> {
    try {
      const created = await this.models.ServiceCategory.create(data);
      return toCategoryRecord(created);
    } catch (error) {
      rethrowMappedError(error);
    }
  }

  /**
   * Finds a service category by primary key.
   *
   * @param id - Category identifier.
   * @returns Category record or null when absent.
   */
  public async findById(id: number): Promise<ServiceCategoryRecord | null> {
    const category = await this.findInstance(id);
    return category ? toCategoryRecord(category) : null;
  }

  /**
   * Lists categories matching filters and pagination.
   *
   * @param query - Search, active and pagination filters.
   * @returns Matching rows and total count.
   */
  public async findMany(
    query: ServiceCategoryListQuery,
  ): Promise<ServiceCategoryListRepositoryResult> {
    const where = buildCategoryListWhere(query);
    const result = await this.models.ServiceCategory.findAndCountAll({
      where,
      limit: query.limit,
      offset: query.offset,
      order: [
        ['name', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return {
      rows: result.rows.map(toCategoryRecord),
      count: result.count,
    };
  }

  /**
   * Updates an existing service category.
   *
   * @param id - Category identifier.
   * @param data - Normalized partial fields.
   * @returns Updated record or null when absent.
   */
  public async update(
    id: number,
    data: UpdateServiceCategoryData,
  ): Promise<ServiceCategoryRecord | null> {
    const category = await this.findInstance(id);

    if (!category) {
      return null;
    }

    try {
      const updated = await category.update(data);
      return toCategoryRecord(updated);
    } catch (error) {
      rethrowMappedError(error);
    }
  }

  /**
   * Marks a category record as inactive.
   *
   * @param id - Category identifier.
   * @returns Deactivated record or null when absent.
   */
  public async deactivate(id: number): Promise<ServiceCategoryRecord | null> {
    const category = await this.findInstance(id);

    if (!category) {
      return null;
    }

    const updated = await category.update({ active: false });
    return toCategoryRecord(updated);
  }

  /**
   * Loads the Sequelize category instance by primary key.
   *
   * @param id - Category identifier.
   * @returns Category model instance or null when absent.
   */
  private async findInstance(id: number): Promise<ServiceCategory | null> {
    return this.models.ServiceCategory.findByPk(id);
  }
}
