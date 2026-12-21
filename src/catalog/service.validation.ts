import type { CreateServiceInput, UpdateServiceInput } from './service.types';
import {
  assertAllowedKeys,
  assertPlainObject,
  normalizeOptionalText,
  normalizeRequiredName,
  parseBodyBoolean,
  parseBodyInteger,
  parsePositiveInteger,
  readAliasedField,
  validationError,
} from './catalog.validation';

const MAX_SERVICE_NAME_LENGTH = 150;
const MAX_DESCRIPTION_LENGTH = 1000;
const CREATE_KEYS = new Set([
  'storeId',
  'store_id',
  'categoryId',
  'category_id',
  'name',
  'description',
  'priceCents',
  'price_cents',
  'durationMinutes',
  'duration_minutes',
]);
const UPDATE_KEYS = new Set([...CREATE_KEYS, 'active']);

/**
 * Parses a non-negative price in cents.
 *
 * @param value - Raw JSON body value.
 * @returns Validated price in cents.
 */
function parsePriceCents(value: unknown): number {
  return parseBodyInteger(value, 'priceCents', 0, 'greater than or equal to 0');
}

/**
 * Parses a positive service duration in minutes.
 *
 * @param value - Raw JSON body value.
 * @returns Validated duration in minutes.
 */
function parseDurationMinutes(value: unknown): number {
  return parseBodyInteger(value, 'durationMinutes', 1, 'greater than 0');
}

/**
 * Parses and normalizes a service creation request body.
 *
 * @param payload - Raw request body.
 * @returns Validated create input; storeId may still be resolved by policy.
 */
export function parseCreateServiceInput(payload: unknown): CreateServiceInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, CREATE_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const categoryField = readAliasedField(source, 'categoryId', 'category_id');
  const nameField = readAliasedField(source, 'name', 'name');
  const descriptionField = readAliasedField(source, 'description', 'description');
  const priceField = readAliasedField(source, 'priceCents', 'price_cents');
  const durationField = readAliasedField(source, 'durationMinutes', 'duration_minutes');

  return {
    storeId:
      storeField.present && storeField.value !== undefined
        ? parsePositiveInteger(storeField.value, 'storeId')
        : undefined,
    categoryId: parsePositiveInteger(categoryField.value, 'categoryId'),
    name: normalizeRequiredName(nameField.value, 'name', MAX_SERVICE_NAME_LENGTH),
    description: normalizeOptionalText(
      descriptionField.value,
      'description',
      MAX_DESCRIPTION_LENGTH,
    ),
    priceCents: parsePriceCents(priceField.value),
    durationMinutes: parseDurationMinutes(durationField.value),
  };
}

/**
 * Parses and normalizes a partial service update request body.
 *
 * @param payload - Raw request body.
 * @returns Validated update input with only present fields.
 */
export function parseUpdateServiceInput(payload: unknown): UpdateServiceInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, UPDATE_KEYS);

  const storeField = readAliasedField(source, 'storeId', 'store_id');
  const categoryField = readAliasedField(source, 'categoryId', 'category_id');
  const nameField = readAliasedField(source, 'name', 'name');
  const descriptionField = readAliasedField(source, 'description', 'description');
  const priceField = readAliasedField(source, 'priceCents', 'price_cents');
  const durationField = readAliasedField(source, 'durationMinutes', 'duration_minutes');
  const activeField = readAliasedField(source, 'active', 'active');
  const fields = [
    storeField,
    categoryField,
    nameField,
    descriptionField,
    priceField,
    durationField,
    activeField,
  ];

  if (!fields.some((field) => field.present)) {
    throw validationError('At least one field is required');
  }

  const update: UpdateServiceInput = {};

  if (storeField.present) {
    update.storeId = parsePositiveInteger(storeField.value, 'storeId');
  }
  if (categoryField.present) {
    update.categoryId = parsePositiveInteger(categoryField.value, 'categoryId');
  }
  if (nameField.present) {
    update.name = normalizeRequiredName(nameField.value, 'name', MAX_SERVICE_NAME_LENGTH);
  }
  if (descriptionField.present) {
    update.description = normalizeOptionalText(
      descriptionField.value,
      'description',
      MAX_DESCRIPTION_LENGTH,
    );
  }
  if (priceField.present) {
    update.priceCents = parsePriceCents(priceField.value);
  }
  if (durationField.present) {
    update.durationMinutes = parseDurationMinutes(durationField.value);
  }
  if (activeField.present) {
    update.active = parseBodyBoolean(activeField.value, 'active');
  }

  return update;
}

/**
 * Parses a service identifier from a route parameter.
 *
 * @param raw - Raw route parameter.
 * @returns Positive integer identifier.
 */
export function parseServiceId(raw: unknown): number {
  return parsePositiveInteger(raw, 'id');
}
