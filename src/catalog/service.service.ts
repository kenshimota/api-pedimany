import type { AuthenticatedActor } from '../auth/actor';
import { HttpError } from '../errors/httpError';
import { buildPagination, calculateOffset } from './catalog.pagination';
import {
  assertCatalogReadAccess,
  assertServiceWriteAccess,
  resolveServiceCreateStoreId,
} from './catalog.policy';
import { validationError } from './catalog.validation';
import {
  DuplicateServiceNameError,
  InvalidServiceCategoryError,
  InvalidServiceStoreError,
  type ServiceRepository,
} from './service.repository';
import type { ServiceListResult, ServiceRecord } from './service.types';
import { parseServiceListQuery } from './service.list-query';
import { canAccessService, canManageService, resolveServiceListScope } from './service.policy';
import {
  parseCreateServiceInput,
  parseServiceId,
  parseUpdateServiceInput,
} from './service.validation';

/**
 * Builds the service not-found error used to hide out-of-scope records.
 *
 * @returns HTTP 404 service not found error.
 */
function createServiceNotFoundError(): HttpError {
  return new HttpError(404, 'SERVICE_NOT_FOUND', 'Service not found');
}

/**
 * Converts known service repository errors into safe HTTP errors.
 *
 * @param error - Error thrown by the repository.
 * @throws HttpError 409 for duplicate service names.
 * @throws HttpError 400 when the referenced store or category does not exist.
 */
function rethrowServiceRepositoryError(error: unknown): never {
  if (error instanceof DuplicateServiceNameError) {
    throw new HttpError(
      409,
      'SERVICE_NAME_DUPLICATE',
      'A service with this name already exists in the store',
    );
  }

  if (error instanceof InvalidServiceStoreError) {
    throw new HttpError(400, 'INVALID_STORE', 'storeId does not exist');
  }

  if (error instanceof InvalidServiceCategoryError) {
    throw new HttpError(400, 'INVALID_CATEGORY', 'categoryId does not exist');
  }

  throw error;
}

/**
 * Application service implementing store-scoped service catalog use cases.
 */
export class ServiceCatalogService {
  /**
   * Creates a service service backed by a repository.
   *
   * @param repository - Service persistence repository.
   */
  public constructor(private readonly repository: ServiceRepository) {}

  /**
   * Creates a service in the store allowed for the actor.
   *
   * @param actor - Authenticated actor.
   * @param payload - Raw request body.
   * @returns Created service record.
   */
  public async create(actor: AuthenticatedActor, payload: unknown): Promise<ServiceRecord> {
    assertServiceWriteAccess(actor);
    const input = parseCreateServiceInput(payload);
    const storeId = resolveServiceCreateStoreId(actor, input.storeId);

    try {
      return await this.repository.create({
        storeId,
        categoryId: input.categoryId,
        name: input.name,
        description: input.description,
        priceCents: input.priceCents,
        durationMinutes: input.durationMinutes,
      });
    } catch (error) {
      rethrowServiceRepositoryError(error);
    }
  }

  /**
   * Lists services visible to the actor with filters and pagination.
   *
   * @param actor - Authenticated actor.
   * @param query - Raw Express query parameters.
   * @returns Paginated service list.
   */
  public async list(actor: AuthenticatedActor, query: unknown): Promise<ServiceListResult> {
    assertCatalogReadAccess(actor);
    const input = parseServiceListQuery(query);
    const scope = resolveServiceListScope(actor, input.storeId, input.active);
    const result = await this.repository.findMany({
      storeId: scope.storeId,
      categoryId: input.categoryId,
      search: input.search,
      active: scope.active,
      limit: input.pageSize,
      offset: calculateOffset(input.page, input.pageSize),
    });

    return {
      data: result.rows,
      pagination: buildPagination(input.page, input.pageSize, result.count),
    };
  }

  /**
   * Obtains a service detail if it is visible to the actor.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Service record.
   */
  public async get(actor: AuthenticatedActor, rawId: unknown): Promise<ServiceRecord> {
    assertCatalogReadAccess(actor);
    const service = await this.repository.findById(parseServiceId(rawId));

    if (!service || !canAccessService(actor, service)) {
      throw createServiceNotFoundError();
    }

    return service;
  }

  /**
   * Updates a service within the actor store scope.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @param payload - Raw request body.
   * @returns Updated service record.
   */
  public async update(
    actor: AuthenticatedActor,
    rawId: unknown,
    payload: unknown,
  ): Promise<ServiceRecord> {
    assertServiceWriteAccess(actor);
    const id = parseServiceId(rawId);
    const existing = await this.findManageable(actor, id);
    const data = parseUpdateServiceInput(payload);

    if (data.storeId !== undefined && data.storeId !== existing.storeId) {
      throw validationError('storeId cannot be changed');
    }

    try {
      const updated = await this.repository.update(id, data);

      if (!updated) {
        throw createServiceNotFoundError();
      }

      return updated;
    } catch (error) {
      rethrowServiceRepositoryError(error);
    }
  }

  /**
   * Performs a logical deletion by marking a manageable service inactive.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Deactivated service record.
   */
  public async deactivate(actor: AuthenticatedActor, rawId: unknown): Promise<ServiceRecord> {
    assertServiceWriteAccess(actor);
    const id = parseServiceId(rawId);
    await this.findManageable(actor, id);
    const deactivated = await this.repository.deactivate(id);

    if (!deactivated) {
      throw createServiceNotFoundError();
    }

    return deactivated;
  }

  /**
   * Loads a service and hides records outside the actor management scope as 404.
   *
   * @param actor - Authenticated actor.
   * @param id - Service identifier.
   * @returns Manageable service record.
   */
  private async findManageable(actor: AuthenticatedActor, id: number): Promise<ServiceRecord> {
    const service = await this.repository.findById(id);

    if (!service || !canManageService(actor, service)) {
      throw createServiceNotFoundError();
    }

    return service;
  }
}
