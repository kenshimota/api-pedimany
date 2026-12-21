import { HttpError } from '../errors/httpError';
import type { CreateStoreInput, UpdateStoreInput } from './store.types';
import {
  assertAllowedKeys,
  assertPlainObject,
  normalizeOptionalText,
  normalizeRequiredName,
  parseBodyBoolean,
  parsePositiveInteger,
  readAliasedField,
  validationError,
} from '../catalog/catalog.validation';

const MAX_STORE_NAME_LENGTH = 150;
const MAX_ADDRESS_LENGTH = 1000;
const MAX_PHONE_LENGTH = 30;
const PHONE_ALLOWED_PATTERN = /^[+\d\s().-]+$/;
const PHONE_NORMALIZED_PATTERN = /^\+?\d{7,15}$/;
const PHONE_FORMATTING_PATTERN = /[\s().-]/g;
const CREATE_KEYS = new Set(['name', 'address', 'phone']);
const UPDATE_KEYS = new Set(['name', 'address', 'phone', 'active']);
const VERIFICATION_KEYS = new Set([
  'verificationStatus',
  'verification_status',
  'verificationStatusId',
  'verification_status_id',
  'verifiedAt',
  'verified_at',
  'verifiedByUserId',
  'verified_by_user_id',
  'verificationNotes',
  'verification_notes',
]);

/**
 * Rejects attempts to write verification fields through the admin store CRUD.
 *
 * Both camelCase and snake_case aliases are rejected with 403 so admins cannot
 * escalate privileges or smuggle verification metadata.
 *
 * @param source - Parsed request object.
 * @throws HttpError 403 when any verification field is present.
 */
function assertNoVerificationFields(source: Record<string, unknown>): void {
  for (const key of Object.keys(source)) {
    if (VERIFICATION_KEYS.has(key)) {
      throw new HttpError(403, 'FORBIDDEN', 'Verification fields cannot be modified');
    }
  }
}

/**
 * Normalizes an optional store contact phone, treating empty values as null.
 *
 * @param value - Raw phone value.
 * @returns Normalized phone digits with optional leading plus, or null.
 */
function normalizeStorePhone(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw validationError('phone must be a string or null');
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.length > MAX_PHONE_LENGTH) {
    throw validationError(`phone must be at most ${MAX_PHONE_LENGTH} characters`);
  }

  if (!PHONE_ALLOWED_PATTERN.test(trimmed)) {
    throw validationError('phone contains invalid characters');
  }

  const normalized = trimmed.replace(PHONE_FORMATTING_PATTERN, '');

  if (!PHONE_NORMALIZED_PATTERN.test(normalized)) {
    throw validationError('phone must contain between 7 and 15 digits');
  }

  return normalized;
}

/**
 * Parses and normalizes a store creation request body.
 *
 * @param payload - Raw request body.
 * @returns Validated store creation input.
 */
export function parseCreateStoreInput(payload: unknown): CreateStoreInput {
  const source = assertPlainObject(payload);
  assertNoVerificationFields(source);
  assertAllowedKeys(source, CREATE_KEYS);

  const nameField = readAliasedField(source, 'name', 'name');
  const addressField = readAliasedField(source, 'address', 'address');
  const phoneField = readAliasedField(source, 'phone', 'phone');

  return {
    name: normalizeRequiredName(nameField.value, 'name', MAX_STORE_NAME_LENGTH),
    address: normalizeOptionalText(addressField.value, 'address', MAX_ADDRESS_LENGTH),
    phone: normalizeStorePhone(phoneField.value),
  };
}

/**
 * Parses and normalizes a partial store update request body.
 *
 * @param payload - Raw request body.
 * @returns Validated update input with only present fields.
 */
export function parseUpdateStoreInput(payload: unknown): UpdateStoreInput {
  const source = assertPlainObject(payload);
  assertNoVerificationFields(source);
  assertAllowedKeys(source, UPDATE_KEYS);

  const nameField = readAliasedField(source, 'name', 'name');
  const addressField = readAliasedField(source, 'address', 'address');
  const phoneField = readAliasedField(source, 'phone', 'phone');
  const activeField = readAliasedField(source, 'active', 'active');
  const fields = [nameField, addressField, phoneField, activeField];

  if (!fields.some((field) => field.present)) {
    throw validationError('At least one field is required');
  }

  const update: UpdateStoreInput = {};

  if (nameField.present) {
    update.name = normalizeRequiredName(nameField.value, 'name', MAX_STORE_NAME_LENGTH);
  }
  if (addressField.present) {
    update.address = normalizeOptionalText(addressField.value, 'address', MAX_ADDRESS_LENGTH);
  }
  if (phoneField.present) {
    update.phone = normalizeStorePhone(phoneField.value);
  }
  if (activeField.present) {
    update.active = parseBodyBoolean(activeField.value, 'active');
  }

  return update;
}

/**
 * Parses a store identifier from a route parameter.
 *
 * @param raw - Raw route parameter.
 * @returns Positive integer identifier.
 */
export function parseStoreId(raw: unknown): number {
  return parsePositiveInteger(raw, 'id');
}
