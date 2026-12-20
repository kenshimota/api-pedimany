import { ForeignKeyConstraintError, UniqueConstraintError, type ModelStatic } from 'sequelize';
import type { Client } from '../models/client.model';
import type { UserClient } from '../models/user-client.model';
import {
  DuplicateClientFieldError,
  InvalidClientStoreError,
  type ClientRepository,
  type DuplicateClientField,
} from './client.repository';
import type {
  ClientListQuery,
  ClientListRepositoryResult,
  ClientRecord,
  ClientUserLink,
  CreateClientData,
  UpdateClientData,
} from './client.types';
import { buildClientListWhere } from './sequelize.client.filters';

export interface SequelizeClientRepositoryModels {
  Client: ModelStatic<Client>;
  UserClient: ModelStatic<UserClient>;
}

/**
 * Converts a Sequelize client instance into a plain API record.
 *
 * @param instance - Persisted Sequelize client instance.
 * @returns Plain client record.
 */
function toClientRecord(instance: Client): ClientRecord {
  return {
    id: instance.id,
    storeId: instance.storeId,
    fullName: instance.fullName,
    phone: instance.phone,
    email: instance.email,
    notes: instance.notes,
    active: instance.active,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Classifies a constraint name or field list into a duplicate client field.
 *
 * @param text - Constraint name or comma-separated field names.
 * @returns Duplicate field when recognizable, otherwise null.
 */
function classifyDuplicateField(text: string): DuplicateClientField | null {
  if (text.includes('email')) {
    return 'email';
  }
  if (text.includes('phone')) {
    return 'phone';
  }

  return null;
}

/**
 * Identifies which unique client field conflicted from a Sequelize error.
 *
 * @param error - Error thrown by Sequelize.
 * @returns Duplicate client field or null when unrelated.
 */
function resolveDuplicateField(error: unknown): DuplicateClientField | null {
  if (!(error instanceof UniqueConstraintError)) {
    return null;
  }

  const original = error.original as { constraint?: unknown } | undefined;
  const constraint = typeof original?.constraint === 'string' ? original.constraint : '';
  const fromConstraint = classifyDuplicateField(constraint);

  if (fromConstraint) {
    return fromConstraint;
  }

  const fields = error.fields && typeof error.fields === 'object' ? Object.keys(error.fields) : [];
  return classifyDuplicateField(fields.join(',')) ?? 'unknown';
}

/**
 * Converts Sequelize constraint violations into domain errors.
 *
 * @param error - Error thrown by a repository write.
 * @throws DuplicateClientFieldError when a store unique constraint is hit.
 * @throws InvalidClientStoreError when the store foreign key does not exist.
 */
function rethrowMappedError(error: unknown): never {
  const field = resolveDuplicateField(error);

  if (field) {
    throw new DuplicateClientFieldError(field);
  }

  if (error instanceof ForeignKeyConstraintError) {
    throw new InvalidClientStoreError();
  }

  throw error;
}

/**
 * Sequelize implementation of the client repository.
 */
export class SequelizeClientRepository implements ClientRepository {
  /**
   * Creates a repository backed by Sequelize models.
   *
   * @param models - Client and user link models.
   */
  public constructor(private readonly models: SequelizeClientRepositoryModels) {}

  /**
   * Persists a new client record.
   *
   * @param data - Normalized client fields.
   * @returns Created client record.
   */
  public async create(data: CreateClientData): Promise<ClientRecord> {
    try {
      const created = await this.models.Client.create(data);
      return toClientRecord(created);
    } catch (error) {
      rethrowMappedError(error);
    }
  }

  /**
   * Finds a client by primary key.
   *
   * @param id - Client identifier.
   * @returns Client record or null when absent.
   */
  public async findById(id: number): Promise<ClientRecord | null> {
    const client = await this.findInstance(id);
    return client ? toClientRecord(client) : null;
  }

  /**
   * Lists clients matching filters and pagination.
   *
   * @param query - Store, search, active, ids and pagination filters.
   * @returns Matching rows and total count.
   */
  public async findMany(query: ClientListQuery): Promise<ClientListRepositoryResult> {
    const where = buildClientListWhere(query);
    const result = await this.models.Client.findAndCountAll({
      where,
      limit: query.limit,
      offset: query.offset,
      order: [
        ['fullName', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return {
      rows: result.rows.map(toClientRecord),
      count: result.count,
    };
  }

  /**
   * Updates an existing client record.
   *
   * @param id - Client identifier.
   * @param data - Normalized partial fields.
   * @returns Updated record or null when absent.
   */
  public async update(id: number, data: UpdateClientData): Promise<ClientRecord | null> {
    const client = await this.findInstance(id);

    if (!client) {
      return null;
    }

    try {
      const updated = await client.update(data);
      return toClientRecord(updated);
    } catch (error) {
      rethrowMappedError(error);
    }
  }

  /**
   * Marks a client record as inactive.
   *
   * @param id - Client identifier.
   * @returns Deactivated record or null when absent.
   */
  public async deactivate(id: number): Promise<ClientRecord | null> {
    const client = await this.findInstance(id);

    if (!client) {
      return null;
    }

    const updated = await client.update({ active: false });
    return toClientRecord(updated);
  }

  /**
   * Lists the user account links for a client.
   *
   * @param clientId - Client identifier.
   * @returns Linked user references without personal credentials.
   */
  public async listUserLinks(clientId: number): Promise<ClientUserLink[]> {
    const links = await this.models.UserClient.findAll({
      where: { clientId },
      order: [['id', 'ASC']],
    });

    return links.map((link) => ({ id: link.id, userId: link.userId }));
  }

  /**
   * Loads the Sequelize client instance by primary key.
   *
   * @param id - Client identifier.
   * @returns Client model instance or null when absent.
   */
  private async findInstance(id: number): Promise<Client | null> {
    return this.models.Client.findByPk(id);
  }
}
