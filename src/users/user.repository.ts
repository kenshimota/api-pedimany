import type {
  CreateUserData,
  LinkedClientRecord,
  UpdateUserData,
  UserListQuery,
  UserListRepositoryResult,
  UserRecord,
} from './user.types';

/**
 * Domain error raised when the unique user email is already registered.
 */
export class DuplicateUserEmailError extends Error {
  /**
   * Creates a duplicate email error.
   */
  constructor() {
    super('User email already exists');
    this.name = 'DuplicateUserEmailError';
  }
}

/**
 * Domain error raised when a requested role name is not in the roles catalog.
 */
export class InvalidUserRoleError extends Error {
  /**
   * Creates an invalid role error.
   *
   * @param roleName - Unknown role name.
   */
  constructor(roleName: string) {
    super(`Unknown role: ${roleName}`);
    this.name = 'InvalidUserRoleError';
  }
}

/**
 * Domain error raised when a referenced store or client does not exist.
 */
export class InvalidUserReferenceError extends Error {
  /**
   * Creates an invalid reference error.
   */
  constructor() {
    super('User reference does not exist');
    this.name = 'InvalidUserReferenceError';
  }
}

export interface UserRepository {
  /**
   * Persists a user with roles and client links in a single operation.
   *
   * @param data - Validated user fields, role names and client identifiers.
   * @returns Created user record including roles and client ids.
   */
  create(data: CreateUserData): Promise<UserRecord>;

  /**
   * Finds a user by primary key including roles and client links.
   *
   * @param id - User identifier.
   * @returns User record or null when absent.
   */
  findById(id: number): Promise<UserRecord | null>;

  /**
   * Finds a user by normalized email for authentication.
   *
   * @param email - Normalized lowercase email.
   * @returns User record with password hash or null when absent.
   */
  findAuthByEmail(email: string): Promise<UserRecord | null>;

  /**
   * Lists users matching admin filters and pagination.
   *
   * @param query - Search, role, store, active and exclusion filters.
   * @returns Matching rows and total count.
   */
  findMany(query: UserListQuery): Promise<UserListRepositoryResult>;

  /**
   * Updates a user and optionally replaces roles and client links.
   *
   * @param id - User identifier.
   * @param data - Partial fields, role names and/or client identifiers.
   * @returns Updated user record or null when absent.
   */
  update(id: number, data: UpdateUserData): Promise<UserRecord | null>;

  /**
   * Marks a user inactive without physically deleting the row.
   *
   * @param id - User identifier.
   * @returns Deactivated user record or null when absent.
   */
  deactivate(id: number): Promise<UserRecord | null>;

  /**
   * Lists client records linked to a user with their store ownership.
   *
   * @param userId - User identifier.
   * @returns Linked client records ordered by link id.
   */
  listLinkedClients(userId: number): Promise<LinkedClientRecord[]>;

  /**
   * Counts active users holding the admin role.
   *
   * @returns Number of active admin users.
   */
  countActiveAdmins(): Promise<number>;

  /**
   * Finds client identifiers actively linked to users.
   *
   * @param clientIds - Candidate client identifiers.
   * @param excludeUserId - Optional user identifier excluded from the check.
   * @returns Conflicting client identifiers linked to active users.
   */
  findActiveClientLinkConflicts(
    clientIds: readonly number[],
    excludeUserId?: number,
  ): Promise<number[]>;
}
