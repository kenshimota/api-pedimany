import type { AuthenticatedActor } from '../auth/actor';
import { HttpError } from '../errors/httpError';
import { assertCatalogReadAccess, assertCategoryWriteAccess } from './catalog.policy';
import { buildPagination, calculateOffset } from './catalog.pagination';
import {
  DuplicateServiceCategoryNameError,
  type ServiceCategoryRepository,
} from './category.repository';
import type {
  ServiceCategoryListResult,
  ServiceCategoryRecord,
  UpdateServiceCategoryData,
} from './category.types';
import { parseServiceCategoryListQuery } from './category.list-query';
import { canAccessCategory, resolveCategoryListActive } from './category.policy';
import {
  parseCreateServiceCategoryInput,
  parseServiceCategoryId,
  parseUpdateServiceCategoryInput,
} from './category.validation';

/**
 * Builds the category not-found error used to hide out-of-scope records.
 *
 * @returns HTTP 404 service category not found error.
 */
function createCategoryNotFoundError(): HttpError {
  return new HttpError(404, 'SERVICE_CATEGORY_NOT_FOUND', 'Service category not found');
}

/**
 * Converts category repository duplicates into HTTP 409 conflicts.
 *
 * @param error - Error thrown by the repository.
 * @throws HttpError 409 for duplicate names.
 */
function rethrowCategoryRepositoryError(error: unknown): never {
  if (error instanceof DuplicateServiceCategoryNameError) {
    throw new HttpError(
      409,
      'SERVICE_CATEGORY_NAME_DUPLICATE',
      'A service category with this name already exists',
    );
  }

  throw error;
}

/**
 * Application service implementing shared service category use cases.
 */
export class ServiceCategoryService {
  /**
   * Creates a category service backed by a repository.
   *
   * @param repository - Service category persistence repository.
   */
  public constructor(private readonly repository: ServiceCategoryRepository) {}

  /**
   * Creates a service category. Only admins may write categories.
   *
   * @param actor - Authenticated actor.
   * @param payload - Raw request body.
   * @returns Created category record.
   */
  public async create(actor: AuthenticatedActor, payload: unknown): Promise<ServiceCategoryRecord> {
    assertCategoryWriteAccess(actor);
    const input = parseCreateServiceCategoryInput(payload);

    try {
      return await this.repository.create({ name: input.name });
    } catch (error) {
      rethrowCategoryRepositoryError(error);
    }
  }

  /**
   * Lists categories visible to the actor with filters and pagination.
   *
   * @param actor - Authenticated actor.
   * @param query - Raw Express query parameters.
   * @returns Paginated category list.
   */
  public async list(actor: AuthenticatedActor, query: unknown): Promise<ServiceCategoryListResult> {
    assertCatalogReadAccess(actor);
    const input = parseServiceCategoryListQuery(query);
    const active = resolveCategoryListActive(actor, input.active);
    const result = await this.repository.findMany({
      search: input.search,
      active,
      limit: input.pageSize,
      offset: calculateOffset(input.page, input.pageSize),
    });

    return {
      data: result.rows,
      pagination: buildPagination(input.page, input.pageSize, result.count),
    };
  }

  /**
   * Obtains a category detail if it is visible to the actor.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Category record.
   */
  public async get(actor: AuthenticatedActor, rawId: unknown): Promise<ServiceCategoryRecord> {
    assertCatalogReadAccess(actor);
    return this.findAccessible(actor, parseServiceCategoryId(rawId));
  }

  /**
   * Updates a category name or active flag. Only admins may write categories.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @param payload - Raw request body.
   * @returns Updated category record.
   */
  public async update(
    actor: AuthenticatedActor,
    rawId: unknown,
    payload: unknown,
  ): Promise<ServiceCategoryRecord> {
    assertCategoryWriteAccess(actor);
    const id = parseServiceCategoryId(rawId);
    await this.findExisting(id);
    const data: UpdateServiceCategoryData = parseUpdateServiceCategoryInput(payload);

    try {
      const updated = await this.repository.update(id, data);

      if (!updated) {
        throw createCategoryNotFoundError();
      }

      return updated;
    } catch (error) {
      rethrowCategoryRepositoryError(error);
    }
  }

  /**
   * Performs a logical deletion by marking an accessible category inactive.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Deactivated category record.
   */
  public async deactivate(
    actor: AuthenticatedActor,
    rawId: unknown,
  ): Promise<ServiceCategoryRecord> {
    assertCategoryWriteAccess(actor);
    const id = parseServiceCategoryId(rawId);
    await this.findExisting(id);
    const deactivated = await this.repository.deactivate(id);

    if (!deactivated) {
      throw createCategoryNotFoundError();
    }

    return deactivated;
  }

  /**
   * Loads a category and hides records outside the actor scope as 404.
   *
   * @param actor - Authenticated actor.
   * @param id - Category identifier.
   * @returns Accessible category record.
   */
  private async findAccessible(
    actor: AuthenticatedActor,
    id: number,
  ): Promise<ServiceCategoryRecord> {
    const category = await this.repository.findById(id);

    if (!category || !canAccessCategory(actor, category)) {
      throw createCategoryNotFoundError();
    }

    return category;
  }

  /**
   * Ensures a category exists before updating or deactivating it.
   *
   * @param id - Category identifier.
   * @returns Existing category record.
   */
  private async findExisting(id: number): Promise<ServiceCategoryRecord> {
    const category = await this.repository.findById(id);

    if (!category) {
      throw createCategoryNotFoundError();
    }

    return category;
  }
}
