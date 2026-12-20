import type {
  ClientListQuery,
  ClientListRepositoryResult,
  ClientRecord,
  ClientUserLink,
  CreateClientData,
  UpdateClientData,
} from './client.types';

export type DuplicateClientField = 'phone' | 'email' | 'unknown';

/**
 * Domain error raised when a store-level unique constraint is violated.
 */
export class DuplicateClientFieldError extends Error {
  public readonly field: DuplicateClientField;

  /**
   * Creates a duplicate conflict error for the affected field.
   *
   * @param field - Field that conflicted inside the store.
   */
  constructor(field: DuplicateClientField) {
    super(`Duplicate client ${field}`);
    this.name = 'DuplicateClientFieldError';
    this.field = field;
  }
}

/**
 * Domain error raised when a client references a store that does not exist.
 */
export class InvalidClientStoreError extends Error {
  /**
   * Creates an invalid store reference error.
   */
  constructor() {
    super('Client store does not exist');
    this.name = 'InvalidClientStoreError';
  }
}

export interface ClientRepository {
  /**
   * Persists a new client record.
   *
   * @param data - Normalized client fields.
   * @returns Created client record.
   */
  create(data: CreateClientData): Promise<ClientRecord>;

  /**
   * Finds a client by primary key.
   *
   * @param id - Client identifier.
   * @returns Client record or null when absent.
   */
  findById(id: number): Promise<ClientRecord | null>;

  /**
   * Lists clients matching filters and pagination.
   *
   * @param query - Store, search, active, ids and pagination filters.
   * @returns Matching rows and total count.
   */
  findMany(query: ClientListQuery): Promise<ClientListRepositoryResult>;

  /**
   * Updates an existing client record.
   *
   * @param id - Client identifier.
   * @param data - Normalized partial fields.
   * @returns Updated record or null when absent.
   */
  update(id: number, data: UpdateClientData): Promise<ClientRecord | null>;

  /**
   * Marks a client record as inactive.
   *
   * @param id - Client identifier.
   * @returns Deactivated record or null when absent.
   */
  deactivate(id: number): Promise<ClientRecord | null>;

  /**
   * Lists the user account links for a client.
   *
   * @param clientId - Client identifier.
   * @returns Linked user references without personal credentials.
   */
  listUserLinks(clientId: number): Promise<ClientUserLink[]>;
}
