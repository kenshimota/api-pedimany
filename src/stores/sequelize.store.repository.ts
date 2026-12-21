import { Op, type ModelStatic, type WhereOptions } from 'sequelize';
import type { Store } from '../models/store.model';
import { combineWhereConditions, escapeLikePattern } from '../catalog/sequelize.catalog.filters';
import type { StoreRepository } from './store.repository';
import type {
  CreateStoreData,
  StoreListQuery,
  StoreListRepositoryResult,
  StoreRecord,
  UpdateStoreData,
} from './store.types';

export interface SequelizeStoreRepositoryModels {
  Store: ModelStatic<Store>;
}

/**
 * Converts a Sequelize store instance into a plain API record.
 *
 * @param instance - Persisted Sequelize store instance.
 * @returns Plain store record.
 */
function toStoreRecord(instance: Store): StoreRecord {
  return {
    id: instance.id,
    name: instance.name,
    address: instance.address,
    phone: instance.phone,
    active: instance.active,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Builds the Sequelize where clause for store list filters.
 *
 * @param query - Search and active filters.
 * @returns Sequelize where options.
 */
function buildStoreListWhere(query: StoreListQuery): WhereOptions {
  const conditions: WhereOptions[] = [];

  if (query.active !== undefined) {
    conditions.push({ active: query.active });
  }

  if (query.search) {
    const pattern = `%${escapeLikePattern(query.search)}%`;
    conditions.push({
      [Op.or]: [
        { name: { [Op.iLike]: pattern } },
        { address: { [Op.iLike]: pattern } },
        { phone: { [Op.iLike]: pattern } },
      ],
    });
  }

  return combineWhereConditions(conditions);
}

/**
 * Sequelize implementation of the store repository.
 */
export class SequelizeStoreRepository implements StoreRepository {
  /**
   * Creates a repository backed by Sequelize models.
   *
   * @param models - Store model.
   */
  public constructor(private readonly models: SequelizeStoreRepositoryModels) {}

  /**
   * Persists a new store record.
   *
   * @param data - Normalized store fields.
   * @returns Created store record.
   */
  public async create(data: CreateStoreData): Promise<StoreRecord> {
    const created = await this.models.Store.create(data);
    return toStoreRecord(created);
  }

  /**
   * Finds a store by primary key.
   *
   * @param id - Store identifier.
   * @returns Store record or null when absent.
   */
  public async findById(id: number): Promise<StoreRecord | null> {
    const store = await this.models.Store.findByPk(id);
    return store ? toStoreRecord(store) : null;
  }

  /**
   * Lists stores matching search, active and pagination filters.
   *
   * @param query - Search, active and pagination filters.
   * @returns Matching rows and total count.
   */
  public async findMany(query: StoreListQuery): Promise<StoreListRepositoryResult> {
    const where = buildStoreListWhere(query);
    const result = await this.models.Store.findAndCountAll({
      where,
      limit: query.limit,
      offset: query.offset,
      order: [
        ['name', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return {
      rows: result.rows.map(toStoreRecord),
      count: result.count,
    };
  }

  /**
   * Updates an existing store record.
   *
   * @param id - Store identifier.
   * @param data - Normalized partial fields.
   * @returns Updated record or null when absent.
   */
  public async update(id: number, data: UpdateStoreData): Promise<StoreRecord | null> {
    const store = await this.models.Store.findByPk(id);

    if (!store) {
      return null;
    }

    const updated = await store.update(data);
    return toStoreRecord(updated);
  }

  /**
   * Marks a store record as inactive.
   *
   * @param id - Store identifier.
   * @returns Deactivated record or null when absent.
   */
  public async deactivate(id: number): Promise<StoreRecord | null> {
    const store = await this.models.Store.findByPk(id);

    if (!store) {
      return null;
    }

    const updated = await store.update({ active: false });
    return toStoreRecord(updated);
  }
}
