import type { AuthenticatedActor } from '../auth/actor';
import { buildPagination, calculateOffset } from '../catalog/catalog.pagination';
import type { ServiceRepository } from '../catalog/service.repository';
import type { ServiceRecord } from '../catalog/service.types';
import {
  assertStoreAdminAccess,
  assertStoreReadAccess,
  isStoreAdmin,
  resolveStoreListActive,
} from './store.policy';
import type { StoreRepository } from './store.repository';
import { createStoreNotFoundError, toStoreDetailView, toStoreView } from './store.support';
import type {
  StoreDetailView,
  StoreListResult,
  StoreManicuristSummary,
  StoreRecord,
} from './store.types';
import type { StoreManicuristDirectory } from './store-manicurist.directory';
import { parseStoreListQuery } from './store.list-query';
import { parseCreateStoreInput, parseStoreId, parseUpdateStoreInput } from './store.validation';

export interface StoreServiceDependencies {
  repository: StoreRepository;
  serviceRepository: ServiceRepository;
  manicuristDirectory: StoreManicuristDirectory;
}

/**
 * Application service implementing store management and active store exposure.
 */
export class StoreService {
  /**
   * Creates a store service backed by injected dependencies.
   *
   * @param dependencies - Store repository, service repository and manicurist port.
   */
  public constructor(private readonly dependencies: StoreServiceDependencies) {}

  /**
   * Creates a store. Restricted to admin actors.
   *
   * @param actor - Authenticated actor.
   * @param payload - Raw request body.
   * @returns Created store record.
   */
  public async create(actor: AuthenticatedActor, payload: unknown): Promise<StoreRecord> {
    assertStoreAdminAccess(actor);
    const input = parseCreateStoreInput(payload);
    return this.dependencies.repository.create({
      name: input.name,
      address: input.address,
      phone: input.phone,
    });
  }

  /**
   * Lists stores visible to the actor with search and pagination.
   *
   * @param actor - Authenticated actor.
   * @param query - Raw Express query parameters.
   * @returns Paginated store list.
   */
  public async list(actor: AuthenticatedActor, query: unknown): Promise<StoreListResult> {
    assertStoreReadAccess(actor);
    const input = parseStoreListQuery(query);
    const active = resolveStoreListActive(actor, input.active);
    const result = await this.dependencies.repository.findMany({
      search: input.search,
      active,
      limit: input.pageSize,
      offset: calculateOffset(input.page, input.pageSize),
    });

    return {
      data: result.rows.map((store) => toStoreView(actor, store)),
      pagination: buildPagination(input.page, input.pageSize, result.count),
    };
  }

  /**
   * Obtains a store detail with its active manicurists and active services.
   *
   * Non-admin actors only see active stores; inactive stores are hidden as 404.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Store detail restricted to the actor role.
   */
  public async get(actor: AuthenticatedActor, rawId: unknown): Promise<StoreDetailView> {
    assertStoreReadAccess(actor);
    const store = await this.findVisible(actor, rawId);
    const [manicurists, services] = await Promise.all([
      this.dependencies.manicuristDirectory.listActiveByStore(store.id),
      this.dependencies.serviceRepository.findActiveByStore(store.id),
    ]);

    return toStoreDetailView(actor, store, manicurists, services);
  }

  /**
   * Lists active manicurists assigned to a visible store.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw store identifier.
   * @returns Active manicurist summaries for the store.
   */
  public async listManicurists(
    actor: AuthenticatedActor,
    rawId: unknown,
  ): Promise<StoreManicuristSummary[]> {
    assertStoreReadAccess(actor);
    const store = await this.findVisible(actor, rawId);
    return this.dependencies.manicuristDirectory.listActiveByStore(store.id);
  }

  /**
   * Lists active services offered by a visible store.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw store identifier.
   * @returns Active services belonging to the store.
   */
  public async listServices(actor: AuthenticatedActor, rawId: unknown): Promise<ServiceRecord[]> {
    assertStoreReadAccess(actor);
    const store = await this.findVisible(actor, rawId);
    return this.dependencies.serviceRepository.findActiveByStore(store.id);
  }

  /**
   * Updates a store. Restricted to admin actors.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @param payload - Raw request body.
   * @returns Updated store record.
   */
  public async update(
    actor: AuthenticatedActor,
    rawId: unknown,
    payload: unknown,
  ): Promise<StoreRecord> {
    assertStoreAdminAccess(actor);
    const id = parseStoreId(rawId);
    await this.loadStoreOrThrow(id);
    const input = parseUpdateStoreInput(payload);
    const updated = await this.dependencies.repository.update(id, input);

    if (!updated) {
      throw createStoreNotFoundError();
    }

    return updated;
  }

  /**
   * Performs a logical deletion by marking a store inactive.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Deactivated store record.
   */
  public async deactivate(actor: AuthenticatedActor, rawId: unknown): Promise<StoreRecord> {
    assertStoreAdminAccess(actor);
    const id = parseStoreId(rawId);
    await this.loadStoreOrThrow(id);
    const deactivated = await this.dependencies.repository.deactivate(id);

    if (!deactivated) {
      throw createStoreNotFoundError();
    }

    return deactivated;
  }

  /**
   * Loads a store by identifier or throws the not-found error when absent.
   *
   * @param id - Store identifier.
   * @returns Existing store record.
   */
  private async loadStoreOrThrow(id: number): Promise<StoreRecord> {
    const store = await this.dependencies.repository.findById(id);

    if (!store) {
      throw createStoreNotFoundError();
    }

    return store;
  }

  /**
   * Loads a store and hides inactive stores from non-admin actors as 404.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Visible store record.
   */
  private async findVisible(actor: AuthenticatedActor, rawId: unknown): Promise<StoreRecord> {
    const store = await this.loadStoreOrThrow(parseStoreId(rawId));

    if (!isStoreAdmin(actor) && !store.active) {
      throw createStoreNotFoundError();
    }

    return store;
  }
}
