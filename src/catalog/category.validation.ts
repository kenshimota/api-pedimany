import type { UpdateServiceCategoryInput } from './category.types';
import {
  assertAllowedKeys,
  assertPlainObject,
  normalizeRequiredName,
  parseBodyBoolean,
  parsePositiveInteger,
  readAliasedField,
  validationError,
} from './catalog.validation';

const MAX_CATEGORY_NAME_LENGTH = 100;
const CREATE_KEYS = new Set(['name']);
const UPDATE_KEYS = new Set(['name', 'active']);

/**
 * Parses and normalizes a service category creation request body.
 *
 * @param payload - Raw request body.
 * @returns Validated category creation input.
 */
export function parseCreateServiceCategoryInput(payload: unknown): { name: string } {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, CREATE_KEYS);

  const nameField = readAliasedField(source, 'name', 'name');

  return {
    name: normalizeRequiredName(nameField.value, 'name', MAX_CATEGORY_NAME_LENGTH),
  };
}

/**
 * Parses and normalizes a partial service category update request body.
 *
 * @param payload - Raw request body.
 * @returns Validated update input with only present fields.
 */
export function parseUpdateServiceCategoryInput(payload: unknown): UpdateServiceCategoryInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, UPDATE_KEYS);

  const nameField = readAliasedField(source, 'name', 'name');
  const activeField = readAliasedField(source, 'active', 'active');

  if (!nameField.present && !activeField.present) {
    throw validationError('At least one field is required');
  }

  const update: UpdateServiceCategoryInput = {};

  if (nameField.present) {
    update.name = normalizeRequiredName(nameField.value, 'name', MAX_CATEGORY_NAME_LENGTH);
  }
  if (activeField.present) {
    update.active = parseBodyBoolean(activeField.value, 'active');
  }

  return update;
}

/**
 * Parses a service category identifier from a route parameter.
 *
 * @param raw - Raw route parameter.
 * @returns Positive integer identifier.
 */
export function parseServiceCategoryId(raw: unknown): number {
  return parsePositiveInteger(raw, 'id');
}
