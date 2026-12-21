import { normalizeEmail } from '../clients/client.normalization';
import {
  assertAllowedKeys,
  assertPlainObject,
  normalizeRequiredName,
  parseOptionalBooleanQuery,
  parseOptionalSearchQuery,
  parsePaginationFields,
  parsePositiveInteger,
  readAliasedField,
  validationError,
} from '../catalog/catalog.validation';
import type { CreateUserInput, ListUsersInput, UpdateUserInput } from './user.types';

const CREATE_KEYS = new Set([
  'storeId',
  'store_id',
  'fullName',
  'full_name',
  'email',
  'password',
  'roles',
  'clientIds',
  'client_ids',
]);
const UPDATE_KEYS = CREATE_KEYS;
const LIST_QUERY_KEYS = new Set([
  'search',
  'q',
  'role',
  'storeId',
  'store_id',
  'active',
  'page',
  'pageSize',
  'page_size',
]);
const MAX_ROLE_LENGTH = 50;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_EMAIL_LENGTH = 150;

/**
 * Normalizes a required email address for a user account.
 *
 * @param value - Raw email value.
 * @returns Lowercase normalized email.
 */
function normalizeUserEmail(value: unknown): string {
  const email = normalizeEmail(value);

  if (email === null) {
    throw validationError('email is required');
  }

  if (email.length > MAX_EMAIL_LENGTH) {
    throw validationError(`email must be at most ${MAX_EMAIL_LENGTH} characters`);
  }

  return email;
}

/**
 * Validates a password for a new or updated user account.
 *
 * @param value - Raw password value.
 * @returns Validated password.
 */
function normalizeUserPassword(value: unknown): string {
  if (typeof value !== 'string') {
    throw validationError('password is required');
  }
  if (value.length < MIN_PASSWORD_LENGTH) {
    throw validationError(`password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (value.length > MAX_PASSWORD_LENGTH) {
    throw validationError(`password must be at most ${MAX_PASSWORD_LENGTH} characters`);
  }

  return value;
}

/**
 * Parses a nullable store identifier from a user payload.
 *
 * @param value - Raw storeId value.
 * @returns Positive integer or null.
 */
function parseNullableStoreId(value: unknown): number | null {
  if (value === null) {
    return null;
  }

  return parsePositiveInteger(value, 'storeId');
}

/**
 * Parses a non-empty roles array without duplicates.
 *
 * @param value - Raw roles value.
 * @returns Validated role names.
 */
function parseRoles(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw validationError('roles must be a non-empty array');
  }

  const roles = value.map((entry) => {
    if (typeof entry !== 'string') {
      throw validationError('roles must contain strings');
    }

    const trimmed = entry.trim();

    if (!trimmed || trimmed.length > MAX_ROLE_LENGTH) {
      throw validationError('roles contains an invalid role name');
    }

    return trimmed;
  });

  if (new Set(roles).size !== roles.length) {
    throw validationError('roles must not contain duplicates');
  }

  return roles;
}

/**
 * Parses an array of client identifiers without duplicates.
 *
 * @param value - Raw clientIds value.
 * @returns Validated client identifiers.
 */
function parseClientIds(value: unknown): number[] {
  if (!Array.isArray(value)) {
    throw validationError('clientIds must be an array');
  }

  const clientIds = value.map((entry) => parsePositiveInteger(entry, 'clientIds'));

  if (new Set(clientIds).size !== clientIds.length) {
    throw validationError('clientIds must not contain duplicates');
  }

  return clientIds;
}

/**
 * Parses and normalizes a user creation request body.
 *
 * @param payload - Raw request body.
 * @returns Validated creation input.
 */
export function parseCreateUserInput(payload: unknown): CreateUserInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, CREATE_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const nameField = readAliasedField(source, 'fullName', 'full_name');
  const clientIdsField = readAliasedField(source, 'clientIds', 'client_ids');

  return {
    storeId: storeField.present ? parseNullableStoreId(storeField.value) : null,
    fullName: normalizeRequiredName(nameField.value, 'fullName', 150),
    email: normalizeUserEmail(source.email),
    password: normalizeUserPassword(source.password),
    roles: parseRoles(source.roles),
    clientIds: clientIdsField.present ? parseClientIds(clientIdsField.value) : [],
  };
}

/**
 * Parses and normalizes a partial user update request body.
 *
 * @param payload - Raw request body.
 * @returns Validated update input with only present fields.
 */
export function parseUpdateUserInput(payload: unknown): UpdateUserInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, UPDATE_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const nameField = readAliasedField(source, 'fullName', 'full_name');
  const emailField = readAliasedField(source, 'email', 'email');
  const passwordField = readAliasedField(source, 'password', 'password');
  const rolesField = readAliasedField(source, 'roles', 'roles');
  const clientIdsField = readAliasedField(source, 'clientIds', 'client_ids');
  const fields = [storeField, nameField, emailField, passwordField, rolesField, clientIdsField];

  if (!fields.some((field) => field.present)) {
    throw validationError('At least one field is required');
  }

  const update: UpdateUserInput = {};
  if (storeField.present) update.storeId = parseNullableStoreId(storeField.value);
  if (nameField.present) update.fullName = normalizeRequiredName(nameField.value, 'fullName', 150);
  if (emailField.present) update.email = normalizeUserEmail(emailField.value);
  if (passwordField.present) update.password = normalizeUserPassword(passwordField.value);
  if (rolesField.present) update.roles = parseRoles(rolesField.value);
  if (clientIdsField.present) update.clientIds = parseClientIds(clientIdsField.value);

  return update;
}

/**
 * Parses user list filters, search and pagination from Express query values.
 *
 * @param query - Raw Express query object.
 * @returns Validated user list input.
 */
export function parseUserListQuery(query: unknown): ListUsersInput {
  const source = assertPlainObject(query);
  assertAllowedKeys(source, LIST_QUERY_KEYS);

  const searchField = readAliasedField(source, 'search', 'q');
  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const roleField = readAliasedField(source, 'role', 'role');
  const { page, pageSize } = parsePaginationFields(source);
  let role: string | undefined;

  if (roleField.present) {
    if (typeof roleField.value !== 'string' || !roleField.value.trim()) {
      throw validationError('role must be a non-empty string');
    }
    role = roleField.value.trim();

    if (role.length > MAX_ROLE_LENGTH) {
      throw validationError(`role must be at most ${MAX_ROLE_LENGTH} characters`);
    }
  }

  return {
    search: searchField.present ? parseOptionalSearchQuery(searchField.value) : undefined,
    role,
    storeId: storeField.present ? parsePositiveInteger(storeField.value, 'storeId') : undefined,
    active: parseOptionalBooleanQuery(source.active, 'active'),
    page,
    pageSize,
  };
}

/**
 * Parses a user identifier from a route parameter.
 *
 * @param raw - Raw route parameter.
 * @returns Positive integer identifier.
 */
export function parseUserId(raw: unknown): number {
  return parsePositiveInteger(raw, 'id');
}
