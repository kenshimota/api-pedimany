import { ForeignKeyConstraintError, UniqueConstraintError, type ModelStatic } from 'sequelize';
import type { Service } from '../models/service.model';
import {
  DuplicateServiceNameError,
  InvalidServiceCategoryError,
  InvalidServiceStoreError,
  type ServiceRepository,
} from './service.repository';
import type {
  CreateServiceData,
  ServiceListQuery,
  ServiceListRepositoryResult,
  ServiceRecord,
  UpdateServiceData,
} from './service.types';
import { buildServiceListWhere } from './sequelize.service.filters';

export interface SequelizeServiceRepositoryModels {
  Service: ModelStatic<Service>;
}

/**
 * Converts a Sequelize service instance into a plain API record.
 *
 * @param instance - Persisted Sequelize service instance.
 * @returns Plain service record.
 */
function toServiceRecord(instance: Service): ServiceRecord {
  return {
    id: instance.id,
    storeId: instance.storeId,
    categoryId: instance.categoryId,
    name: instance.name,
    description: instance.description,
    priceCents: instance.priceCents,
    durationMinutes: instance.durationMinutes,
    active: instance.active,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Identifies whether a foreign key failure belongs to the store or category.
 *
 * @param error - Sequelize foreign key constraint error.
 * @returns Target table classification.
 */
function classifyForeignKeyFailure(error: ForeignKeyConstraintError): 'store' | 'category' {
  const original = error.original as { constraint?: unknown; detail?: unknown } | undefined;
  const fragments = [
    typeof original?.constraint === 'string' ? original.constraint : '',
    typeof original?.detail === 'string' ? original.detail : '',
    error.message,
    Object.keys(error.fields ?? {}).join(','),
  ]
    .join(' ')
    .toLowerCase();

  if (fragments.includes('category') || fragments.includes('service_categories')) {
    return 'category';
  }

  return 'store';
}

/**
 * Converts Sequelize constraint violations into domain errors.
 *
 * @param error - Error thrown by a repository write.
 * @throws DuplicateServiceNameError when the store/name unique constraint is hit.
 * @throws InvalidServiceCategoryError when the category foreign key does not exist.
 * @throws InvalidServiceStoreError when the store foreign key does not exist.
 */
function rethrowMappedError(error: unknown): never {
  if (error instanceof UniqueConstraintError) {
    throw new DuplicateServiceNameError();
  }

  if (error instanceof ForeignKeyConstraintError) {
    if (classifyForeignKeyFailure(error) === 'category') {
      throw new InvalidServiceCategoryError();
    }

    throw new InvalidServiceStoreError();
  }

  throw error;
}

/**
 * Sequelize implementation of the service catalog repository.
 */
export class SequelizeServiceRepository implements ServiceRepository {
  /**
   * Creates a repository backed by Sequelize models.
   *
   * @param models - Service model.
   */
  public constructor(private readonly models: SequelizeServiceRepositoryModels) {}

  /**
   * Persists a new service record.
   *
   * @param data - Normalized service fields.
   * @returns Created service record.
   */
  public async create(data: CreateServiceData): Promise<ServiceRecord> {
    try {
      const created = await this.models.Service.create(data);
      return toServiceRecord(created);
    } catch (error) {
      rethrowMappedError(error);
    }
  }

  /**
   * Finds a service by primary key.
   *
   * @param id - Service identifier.
   * @returns Service record or null when absent.
   */
  public async findById(id: number): Promise<ServiceRecord | null> {
    const service = await this.findInstance(id);
    return service ? toServiceRecord(service) : null;
  }

  /**
   * Lists services matching filters and pagination.
   *
   * @param query - Store, category, search, active and pagination filters.
   * @returns Matching rows and total count.
   */
  public async findMany(query: ServiceListQuery): Promise<ServiceListRepositoryResult> {
    const where = buildServiceListWhere(query);
    const result = await this.models.Service.findAndCountAll({
      where,
      limit: query.limit,
      offset: query.offset,
      order: [
        ['name', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return {
      rows: result.rows.map(toServiceRecord),
      count: result.count,
    };
  }

  /**
   * Lists all active services belonging to a store.
   *
   * @param storeId - Store identifier.
   * @returns Active services ordered by name and identifier.
   */
  public async findActiveByStore(storeId: number): Promise<ServiceRecord[]> {
    const services = await this.models.Service.findAll({
      where: { storeId, active: true },
      order: [
        ['name', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return services.map(toServiceRecord);
  }

  /**
   * Updates an existing service record.
   *
   * @param id - Service identifier.
   * @param data - Normalized partial fields.
   * @returns Updated record or null when absent.
   */
  public async update(id: number, data: UpdateServiceData): Promise<ServiceRecord | null> {
    const service = await this.findInstance(id);

    if (!service) {
      return null;
    }

    try {
      const updated = await service.update(data);
      return toServiceRecord(updated);
    } catch (error) {
      rethrowMappedError(error);
    }
  }

  /**
   * Marks a service record as inactive.
   *
   * @param id - Service identifier.
   * @returns Deactivated record or null when absent.
   */
  public async deactivate(id: number): Promise<ServiceRecord | null> {
    const service = await this.findInstance(id);

    if (!service) {
      return null;
    }

    const updated = await service.update({ active: false });
    return toServiceRecord(updated);
  }

  /**
   * Loads the Sequelize service instance by primary key.
   *
   * @param id - Service identifier.
   * @returns Service model instance or null when absent.
   */
  private async findInstance(id: number): Promise<Service | null> {
    return this.models.Service.findByPk(id);
  }
}
