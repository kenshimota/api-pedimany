import { Op, type ModelStatic, type WhereOptions } from 'sequelize';
import type { Store } from '../models/store.model';
import type { StoreVerificationStatus } from '../models/store-verification-status.model';
import { combineWhereConditions, escapeLikePattern } from '../catalog/sequelize.catalog.filters';
import type { StoreRepository } from './store.repository';
import {
  buildStoreVerificationInclude,
  loadStoreRecordById,
  requireVerificationStatus,
  toStoreRecord,
  type StoreModelSet,
  type StoreWithVerificationStatus,
} from './sequelize.store.mapper';
import {
  STORE_VERIFICATION_UNVERIFIED,
  type CreateStoreData,
  type StoreListQuery,
  type StoreListRepositoryResult,
  type StoreRecord,
  type UpdateStoreData,
} from './store.types';

export interface SequelizeStoreRepositoryModels extends StoreModelSet {
  Store: ModelStatic<Store>;
  StoreVerificationStatus: ModelStatic<StoreVerificationStatus>;
}

/**
 * Builds the Sequelize where clause for store list filters.
 *
 * @param query - Search and active filters.
 * @param verificationStatusId - Optional resolved verification status identifier.
 * @returns Sequelize where options.
 */
function buildStoreListWhere(query: StoreListQuery, verificationStatusId?: number): WhereOptions {
  const conditions: WhereOptions[] = [];

  if (query.active !== undefined) {
    conditions.push({ active: query.active });
  }

  if (verificationStatusId !== undefined) {
    conditions.push({ verificationStatusId });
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
   * @param models - Store and verification status models.
   */
  public constructor(private readonly models: SequelizeStoreRepositoryModels) {}

  /**
   * Persists a new store record as unverified at the application and DB level.
   *
   * @param data - Normalized store fields.
   * @returns Created store record.
   */
  public async create(data: CreateStoreData): Promise<StoreRecord> {
    const status = await requireVerificationStatus(this.models, STORE_VERIFICATION_UNVERIFIED);
    const created = await this.models.Store.create({
      ...data,
      verificationStatusId: status.id,
      verifiedAt: null,
      verifiedByUserId: null,
      verificationNotes: null,
    });
    const record = await loadStoreRecordById(this.models, created.id);

    if (!record) {
      throw new Error('Created store could not be reloaded');
    }

    return record;
  }

  /**
   * Finds a store by primary key.
   *
   * @param id - Store identifier.
   * @returns Store record or null when absent.
   */
  public async findById(id: number): Promise<StoreRecord | null> {
    return loadStoreRecordById(this.models, id);
  }

  /**
   * Lists stores matching search, active, verification and pagination filters.
   *
   * @param query - Search, active, verification status and pagination filters.
   * @returns Matching rows and total count.
   */
  public async findMany(query: StoreListQuery): Promise<StoreListRepositoryResult> {
    let verificationStatusId: number | undefined;

    if (query.verificationStatus) {
      const status = await this.models.StoreVerificationStatus.findOne({
        where: { name: query.verificationStatus },
      });

      if (!status) {
        return { rows: [], count: 0 };
      }

      verificationStatusId = status.id;
    }

    const result = await this.models.Store.findAndCountAll({
      where: buildStoreListWhere(query, verificationStatusId),
      include: [buildStoreVerificationInclude(this.models)],
      limit: query.limit,
      offset: query.offset,
      order: [
        ['name', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return {
      rows: result.rows.map((row) => toStoreRecord(row as StoreWithVerificationStatus)),
      count: result.count,
    };
  }

  /**
   * Updates an existing store record without touching verification fields.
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

    await store.update(data);
    return loadStoreRecordById(this.models, id);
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

    await store.update({ active: false });
    return loadStoreRecordById(this.models, id);
  }
}
