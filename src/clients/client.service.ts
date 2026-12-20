import type { AuthenticatedActor } from '../auth/actor';
import { HttpError } from '../errors/httpError';
import {
  assertCanDeactivateClient,
  assertHasClientAccess,
  canAccessClient,
  canManageStore,
  canViewAllClientLinks,
  resolveCreateStoreId,
  resolveListScope,
} from './client.policy';
import {
  DuplicateClientFieldError,
  InvalidClientStoreError,
  type ClientRepository,
  type DuplicateClientField,
} from './client.repository';
import type { ClientDetail, ClientListResult, ClientRecord } from './client.types';
import { parseClientListQuery } from './client.list-query';
import { parseClientId, parseCreateClientInput, parseUpdateClientInput } from './client.validation';

const DUPLICATE_FIELD_ERRORS: Record<DuplicateClientField, { code: string; message: string }> = {
  phone: {
    code: 'CLIENT_PHONE_DUPLICATE',
    message: 'A client with this phone already exists in the store',
  },
  email: {
    code: 'CLIENT_EMAIL_DUPLICATE',
    message: 'A client with this email already exists in the store',
  },
  unknown: {
    code: 'CLIENT_DUPLICATE',
    message: 'A client with the same contact information already exists in the store',
  },
};

/**
 * Builds the client not-found error used to hide out-of-scope records.
 *
 * @returns HTTP 404 client not found error.
 */
function createClientNotFoundError(): HttpError {
  return new HttpError(404, 'CLIENT_NOT_FOUND', 'Client not found');
}

/**
 * Maps duplicate field errors to clear HTTP 409 responses.
 *
 * @param field - Conflicting client field.
 * @returns HTTP 409 conflict error.
 */
function createConflictError(field: DuplicateClientField): HttpError {
  const { code, message } = DUPLICATE_FIELD_ERRORS[field];
  return new HttpError(409, code, message);
}

/**
 * Converts known repository errors into HTTP errors and rethrows others.
 *
 * @param error - Error thrown by the repository.
 * @throws HttpError 409 for duplicate store contact fields.
 * @throws HttpError 400 when the referenced store does not exist.
 */
function rethrowRepositoryError(error: unknown): never {
  if (error instanceof DuplicateClientFieldError) {
    throw createConflictError(error.field);
  }

  if (error instanceof InvalidClientStoreError) {
    throw new HttpError(400, 'INVALID_STORE', 'storeId does not exist');
  }

  throw error;
}

/**
 * Hides internal notes from actors without staff access to the client store.
 *
 * @param client - Persisted client record.
 * @param actor - Authenticated actor.
 * @returns Client record safe to return to the actor.
 */
function sanitizeClientForActor(client: ClientRecord, actor: AuthenticatedActor): ClientRecord {
  if (canManageStore(actor, client.storeId)) {
    return client;
  }

  return { ...client, notes: null };
}

/**
 * Application service implementing client use cases and base role scoping.
 */
export class ClientService {
  /**
   * Creates a client service backed by a repository.
   *
   * @param repository - Client persistence repository.
   */
  public constructor(private readonly repository: ClientRepository) {}

  /**
   * Creates a client in the store allowed for the actor.
   *
   * @param actor - Authenticated actor.
   * @param payload - Raw request body.
   * @returns Created client detail without credentials.
   */
  public async create(actor: AuthenticatedActor, payload: unknown): Promise<ClientDetail> {
    assertHasClientAccess(actor);
    const input = parseCreateClientInput(payload);
    const storeId = resolveCreateStoreId(actor, input.storeId);

    try {
      const created = await this.repository.create({
        storeId,
        fullName: input.fullName,
        phone: input.phone,
        email: input.email,
        notes: input.notes,
      });

      return { ...created, userLinks: [] };
    } catch (error) {
      rethrowRepositoryError(error);
    }
  }

  /**
   * Lists clients visible to the actor with filters and pagination.
   *
   * @param actor - Authenticated actor.
   * @param query - Raw Express query parameters.
   * @returns Paginated client list.
   */
  public async list(actor: AuthenticatedActor, query: unknown): Promise<ClientListResult> {
    assertHasClientAccess(actor);
    const input = parseClientListQuery(query);
    const scope = resolveListScope(actor, input.storeId);
    const paginationBase = { page: input.page, pageSize: input.pageSize };

    if (scope.clientIds && scope.clientIds.length === 0) {
      return { data: [], pagination: { ...paginationBase, total: 0, totalPages: 0 } };
    }

    const result = await this.repository.findMany({
      storeId: scope.storeId,
      search: input.search,
      active: input.active,
      ids: scope.clientIds,
      unionScope: scope.unionScope,
      limit: input.pageSize,
      offset: (input.page - 1) * input.pageSize,
    });

    return {
      data: result.rows.map((client) => sanitizeClientForActor(client, actor)),
      pagination: {
        ...paginationBase,
        total: result.count,
        totalPages: Math.ceil(result.count / input.pageSize),
      },
    };
  }

  /**
   * Obtains a client detail if it is inside the actor scope.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Client detail including user links.
   */
  public async get(actor: AuthenticatedActor, rawId: unknown): Promise<ClientDetail> {
    assertHasClientAccess(actor);
    const client = await this.findAccessible(actor, parseClientId(rawId));
    return this.withLinks(client, actor);
  }

  /**
   * Updates contact data and notes for an accessible client.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @param payload - Raw request body.
   * @returns Updated client detail including user links.
   */
  public async update(
    actor: AuthenticatedActor,
    rawId: unknown,
    payload: unknown,
  ): Promise<ClientDetail> {
    assertHasClientAccess(actor);
    const id = parseClientId(rawId);
    const client = await this.findAccessible(actor, id);
    const data = parseUpdateClientInput(payload);

    if (data.notes !== undefined && !canManageStore(actor, client.storeId)) {
      throw new HttpError(403, 'FORBIDDEN', 'Not allowed to modify notes for this client');
    }

    try {
      const updated = await this.repository.update(id, data);

      if (!updated) {
        throw createClientNotFoundError();
      }

      return this.withLinks(updated, actor);
    } catch (error) {
      rethrowRepositoryError(error);
    }
  }

  /**
   * Performs a logical deletion by marking an accessible client inactive.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Deactivated client detail including user links.
   */
  public async deactivate(actor: AuthenticatedActor, rawId: unknown): Promise<ClientDetail> {
    assertHasClientAccess(actor);
    const id = parseClientId(rawId);
    const client = await this.findAccessible(actor, id);
    assertCanDeactivateClient(actor, client);
    const deactivated = await this.repository.deactivate(id);

    if (!deactivated) {
      throw createClientNotFoundError();
    }

    return this.withLinks(deactivated, actor);
  }

  /**
   * Loads a client and hides records outside the actor scope as 404.
   *
   * @param actor - Authenticated actor.
   * @param id - Client identifier.
   * @returns Accessible client record.
   */
  private async findAccessible(actor: AuthenticatedActor, id: number): Promise<ClientRecord> {
    const client = await this.repository.findById(id);

    if (!client || !canAccessClient(actor, client)) {
      throw createClientNotFoundError();
    }

    return client;
  }

  /**
   * Adds linked user references allowed for the actor to a client record.
   *
   * @param client - Client record.
   * @param actor - Authenticated actor.
   * @returns Client detail with user links.
   */
  private async withLinks(client: ClientRecord, actor: AuthenticatedActor): Promise<ClientDetail> {
    const links = await this.repository.listUserLinks(client.id);
    const userLinks = canViewAllClientLinks(actor, client)
      ? links
      : links.filter((link) => link.userId === actor.id);

    return { ...sanitizeClientForActor(client, actor), userLinks };
  }
}
