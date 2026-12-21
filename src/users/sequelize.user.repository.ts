import { Op, ForeignKeyConstraintError, UniqueConstraintError } from 'sequelize';
import type { ModelStatic } from 'sequelize';
import { ROLE_ADMIN } from '../auth/actor';
import type { Client } from '../models/client.model';
import type { Role } from '../models/role.model';
import type { UserClient } from '../models/user-client.model';
import type { UserRole } from '../models/user-role.model';
import type { User } from '../models/user.model';
import {
  DuplicateUserEmailError,
  InvalidUserReferenceError,
  type UserRepository,
} from './user.repository';
import type {
  CreateUserData,
  LinkedClientRecord,
  UpdateUserData,
  UserListQuery,
  UserListRepositoryResult,
  UserRecord,
} from './user.types';
import {
  applyUserColumns,
  composeUserRecords,
  findUserRecordById,
  replaceUserClientLinks,
  replaceUserRoles,
  requireUserSequelize,
  resolveRoleInstances,
  type UserModelSet,
} from './sequelize.user.access';
import { buildUserListWhere } from './sequelize.user.filters';
import { findActiveClientLinkConflicts as findActiveClientLinkConflictsQuery } from './sequelize.user.links';
import { toLinkedClientRecord, type UserClientWithClient } from './sequelize.user.mapper';

export interface SequelizeUserRepositoryModels extends UserModelSet {
  User: ModelStatic<User>;
  Role: ModelStatic<Role>;
  UserRole: ModelStatic<UserRole>;
  UserClient: ModelStatic<UserClient>;
  Client: ModelStatic<Client>;
}

/**
 * Classifies constraint errors into domain errors without leaking details.
 *
 * @param error - Error thrown by a repository write.
 * @throws DuplicateUserEmailError when the user email is duplicated.
 * @throws InvalidUserReferenceError for other constraint violations.
 */
function rethrowMappedUserError(error: unknown): never {
  if (error instanceof UniqueConstraintError) {
    const original = error.original as { constraint?: unknown } | undefined;
    const constraint = typeof original?.constraint === 'string' ? original.constraint : '';
    const fields =
      error.fields && typeof error.fields === 'object' ? Object.keys(error.fields) : [];

    if (`${constraint},${fields.join(',')}`.includes('email')) {
      throw new DuplicateUserEmailError();
    }

    throw new InvalidUserReferenceError();
  }

  if (error instanceof ForeignKeyConstraintError) {
    throw new InvalidUserReferenceError();
  }

  throw error;
}

/**
 * Sequelize implementation of the user repository.
 */
export class SequelizeUserRepository implements UserRepository {
  /**
   * Creates a repository backed by user, role and link models.
   *
   * @param models - User, role, user role, user client and client models.
   */
  public constructor(private readonly models: SequelizeUserRepositoryModels) {}

  /**
   * Persists a user with roles and client links in one transaction.
   *
   * @param data - Validated user fields, role names and client identifiers.
   * @returns Created user record.
   */
  public async create(data: CreateUserData): Promise<UserRecord> {
    try {
      return await requireUserSequelize(this.models).transaction(async (transaction) => {
        const roles = await resolveRoleInstances(this.models, data.roles, transaction);
        const user = await this.models.User.create(
          {
            storeId: data.storeId,
            fullName: data.fullName,
            email: data.email,
            passwordHash: data.passwordHash,
            active: true,
          },
          { transaction },
        );

        await replaceUserRoles(this.models, user.id, roles, transaction);
        await replaceUserClientLinks(this.models, user.id, data.clientIds, transaction);

        const record = await findUserRecordById(this.models, user.id, transaction);

        if (!record) {
          throw new Error('Created user could not be reloaded');
        }

        return record;
      });
    } catch (error) {
      rethrowMappedUserError(error);
    }
  }

  /**
   * Finds a user by primary key including roles and client links.
   *
   * @param id - User identifier.
   * @returns User record or null when absent.
   */
  public async findById(id: number): Promise<UserRecord | null> {
    return findUserRecordById(this.models, id);
  }

  /**
   * Finds a user by normalized email for authentication.
   *
   * @param email - Normalized lowercase email.
   * @returns User record or null when absent.
   */
  public async findAuthByEmail(email: string): Promise<UserRecord | null> {
    const user = await this.models.User.findOne({ where: { email } });
    return user ? ((await composeUserRecords(this.models, [user]))[0] ?? null) : null;
  }

  /**
   * Lists users matching admin filters and pagination.
   *
   * @param query - Search, role, store, active and exclusion filters.
   * @returns Matching rows and total count.
   */
  public async findMany(query: UserListQuery): Promise<UserListRepositoryResult> {
    const where = await buildUserListWhere(this.models, query);

    if (where === null) {
      return { rows: [], count: 0 };
    }

    const result = await this.models.User.findAndCountAll({
      where,
      limit: query.limit,
      offset: query.offset,
      order: [
        ['fullName', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return { rows: await composeUserRecords(this.models, result.rows), count: result.count };
  }

  /**
   * Updates a user and replaces roles/client links when provided.
   *
   * @param id - User identifier.
   * @param data - Partial user fields, role names and/or client identifiers.
   * @returns Updated user record or null when absent.
   */
  public async update(id: number, data: UpdateUserData): Promise<UserRecord | null> {
    try {
      return await requireUserSequelize(this.models).transaction(async (transaction) => {
        const user = await this.models.User.findByPk(id, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (!user) {
          return null;
        }

        const fields: Partial<{
          storeId: number | null;
          fullName: string;
          email: string;
          passwordHash: string;
        }> = {};
        if (data.storeId !== undefined) fields.storeId = data.storeId;
        if (data.fullName !== undefined) fields.fullName = data.fullName;
        if (data.email !== undefined) fields.email = data.email;
        if (data.passwordHash !== undefined) fields.passwordHash = data.passwordHash;
        await applyUserColumns(user, fields, transaction);

        if (data.roles !== undefined) {
          const roles = await resolveRoleInstances(this.models, data.roles, transaction);
          await replaceUserRoles(this.models, id, roles, transaction);
        }
        if (data.clientIds !== undefined) {
          await replaceUserClientLinks(this.models, id, data.clientIds, transaction);
        }

        return findUserRecordById(this.models, id, transaction);
      });
    } catch (error) {
      rethrowMappedUserError(error);
    }
  }

  /**
   * Marks a user inactive without deleting the row.
   *
   * @param id - User identifier.
   * @returns Deactivated user record or null when absent.
   */
  public async deactivate(id: number): Promise<UserRecord | null> {
    const user = await this.models.User.findByPk(id);

    if (!user) {
      return null;
    }

    await user.update({ active: false });
    return findUserRecordById(this.models, id);
  }

  /**
   * Lists client records linked to a user with their store ownership.
   *
   * @param userId - User identifier.
   * @returns Linked client records ordered by link id.
   */
  public async listLinkedClients(userId: number): Promise<LinkedClientRecord[]> {
    const links = (await this.models.UserClient.findAll({
      where: { userId },
      include: [{ model: this.models.Client, as: 'client' }],
      order: [['id', 'ASC']],
    })) as UserClientWithClient[];

    return links.map((link) => toLinkedClientRecord(link));
  }

  /**
   * Counts active users holding the admin role.
   *
   * @returns Number of active admin users.
   */
  public async countActiveAdmins(): Promise<number> {
    const role = await this.models.Role.findOne({ where: { name: ROLE_ADMIN } });

    if (!role) {
      return 0;
    }

    const links = await this.models.UserRole.findAll({
      where: { roleId: role.id },
      attributes: ['userId'],
    });
    const ids = links.map((link) => link.userId);

    if (ids.length === 0) {
      return 0;
    }

    return this.models.User.count({ where: { id: { [Op.in]: ids }, active: true } });
  }

  /**
   * Finds client identifiers actively linked to other users.
   *
   * @param clientIds - Candidate client identifiers.
   * @param excludeUserId - Optional user identifier excluded from the check.
   * @returns Conflicting client identifiers linked to active users.
   */
  public async findActiveClientLinkConflicts(
    clientIds: readonly number[],
    excludeUserId?: number,
  ): Promise<number[]> {
    return findActiveClientLinkConflictsQuery(this.models, clientIds, excludeUserId);
  }
}
