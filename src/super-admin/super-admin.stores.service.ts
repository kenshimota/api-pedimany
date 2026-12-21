import type { AuthenticatedActor } from '../auth/actor';
import { buildPagination, calculateOffset } from '../catalog/catalog.pagination';
import type { PaginatedListResult } from '../catalog/catalog.types';
import type { StoreRepository } from '../stores/store.repository';
import { createStoreNotFoundError } from '../stores/store.support';
import type { StoreRecord } from '../stores/store.types';
import type { StoreVerificationRepository } from '../stores/store.verification.repository';
import type { SuperAdminStoreDetail } from '../stores/store.verification.types';
import { parseStoreId } from '../stores/store.validation';
import { assertSuperAdminAccess } from './super-admin.stores.policy';
import {
  parseSuperAdminStoreListQuery,
  parseVerificationUpdateInput,
} from './super-admin.stores.validation';

export interface SuperAdminStoresServiceDependencies {
  repository: StoreRepository;
  verificationRepository: StoreVerificationRepository;
  clock?: () => Date;
}

/**
 * Application service implementing platform verification of registered stores.
 */
export class SuperAdminStoresService {
  private readonly clock: () => Date;

  /**
   * Creates a super-admin stores service backed by injected dependencies.
   *
   * @param dependencies - Store repository, verification repository and clock.
   */
  public constructor(private readonly dependencies: SuperAdminStoresServiceDependencies) {
    this.clock = dependencies.clock ?? (() => new Date());
  }

  /**
   * Lists all stores with verification, activity, search and pagination filters.
   *
   * @param actor - Authenticated actor.
   * @param query - Raw Express query parameters.
   * @returns Paginated stores with full verification metadata.
   */
  public async list(
    actor: AuthenticatedActor,
    query: unknown,
  ): Promise<PaginatedListResult<StoreRecord>> {
    assertSuperAdminAccess(actor);
    const input = parseSuperAdminStoreListQuery(query);
    const result = await this.dependencies.repository.findMany({
      search: input.search,
      active: input.active,
      verificationStatus: input.verificationStatus,
      limit: input.pageSize,
      offset: calculateOffset(input.page, input.pageSize),
    });

    return {
      data: result.rows,
      pagination: buildPagination(input.page, input.pageSize, result.count),
    };
  }

  /**
   * Obtains a store detail with its verification metadata and audit history.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Store detail including verification events.
   */
  public async get(actor: AuthenticatedActor, rawId: unknown): Promise<SuperAdminStoreDetail> {
    assertSuperAdminAccess(actor);
    const id = parseStoreId(rawId);
    const store = await this.requireStore(id);
    const verificationEvents =
      await this.dependencies.verificationRepository.findEventsByStoreId(id);
    return { ...store, verificationEvents };
  }

  /**
   * Transitions a store to `verified` or `unverified` atomically.
   *
   * Repeating the current status returns the store unchanged without touching
   * notes, verification metadata or inserting an audit event.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @param payload - Raw request body with target status and optional notes.
   * @returns Updated store record.
   */
  public async updateVerification(
    actor: AuthenticatedActor,
    rawId: unknown,
    payload: unknown,
  ): Promise<StoreRecord> {
    assertSuperAdminAccess(actor);
    const id = parseStoreId(rawId);
    const input = parseVerificationUpdateInput(payload);
    const result = await this.dependencies.verificationRepository.applyVerification({
      storeId: id,
      verificationStatus: input.verificationStatus,
      actorId: actor.id,
      notes: input.notes,
      now: this.clock(),
    });

    if (!result) {
      throw createStoreNotFoundError();
    }

    return result.store;
  }

  /**
   * Loads a store or throws the generic not-found error.
   *
   * @param id - Store identifier.
   * @returns Existing store record.
   */
  private async requireStore(id: number): Promise<StoreRecord> {
    const store = await this.dependencies.repository.findById(id);

    if (!store) {
      throw createStoreNotFoundError();
    }

    return store;
  }
}
