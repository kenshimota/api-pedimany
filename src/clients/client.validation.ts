import type { CreateClientInput, UpdateClientInput } from './client.types';
import {
  normalizeEmail,
  normalizeFullName,
  normalizeNotes,
  normalizePhone,
  parsePositiveInteger,
  validationError,
} from './client.normalization';
import { assertAllowedKeys, assertPlainObject, readAliasedField } from './client.payload';

const CREATE_KEYS = new Set([
  'storeId',
  'store_id',
  'fullName',
  'full_name',
  'phone',
  'email',
  'notes',
]);
const UPDATE_KEYS = new Set(['fullName', 'full_name', 'phone', 'email', 'notes']);

/**
 * Parses and normalizes a client creation request body.
 *
 * @param payload - Raw request body.
 * @returns Validated create input; storeId may still be resolved by policy.
 */
export function parseCreateClientInput(payload: unknown): CreateClientInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, CREATE_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const nameField = readAliasedField(source, 'fullName', 'full_name');
  const phoneField = readAliasedField(source, 'phone', 'phone');
  const emailField = readAliasedField(source, 'email', 'email');
  const notesField = readAliasedField(source, 'notes', 'notes');

  return {
    storeId:
      storeField.present && storeField.value !== undefined
        ? parsePositiveInteger(storeField.value, 'storeId')
        : undefined,
    fullName: normalizeFullName(nameField.value),
    phone: normalizePhone(phoneField.value),
    email: normalizeEmail(emailField.value),
    notes: normalizeNotes(notesField.value),
  };
}

/**
 * Parses and normalizes a partial client update request body.
 *
 * @param payload - Raw request body.
 * @returns Validated update input with only present fields.
 */
export function parseUpdateClientInput(payload: unknown): UpdateClientInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, UPDATE_KEYS);

  const nameField = readAliasedField(source, 'fullName', 'full_name');
  const phoneField = readAliasedField(source, 'phone', 'phone');
  const emailField = readAliasedField(source, 'email', 'email');
  const notesField = readAliasedField(source, 'notes', 'notes');

  if (!nameField.present && !phoneField.present && !emailField.present && !notesField.present) {
    throw validationError('At least one field is required');
  }

  const update: UpdateClientInput = {};

  if (nameField.present) {
    update.fullName = normalizeFullName(nameField.value);
  }
  if (phoneField.present) {
    update.phone = normalizePhone(phoneField.value);
  }
  if (emailField.present) {
    update.email = normalizeEmail(emailField.value);
  }
  if (notesField.present) {
    update.notes = normalizeNotes(notesField.value);
  }

  return update;
}

/**
 * Parses a client identifier from a route parameter.
 *
 * @param raw - Raw route parameter.
 * @returns Positive integer identifier.
 */
export function parseClientId(raw: unknown): number {
  return parsePositiveInteger(raw, 'id');
}
