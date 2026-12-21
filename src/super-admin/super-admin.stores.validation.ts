import {
  assertAllowedKeys,
  assertPlainObject,
  normalizeOptionalText,
  parseOptionalBooleanQuery,
  parseOptionalSearchQuery,
  parsePaginationFields,
  readAliasedField,
  validationError,
} from '../catalog/catalog.validation';
import {
  STORE_VERIFICATION_UNVERIFIED,
  STORE_VERIFICATION_VERIFIED,
  type StoreVerificationStatusName,
} from '../stores/store.types';
import type {
  SuperAdminStoreListInput,
  SuperAdminVerificationInput,
} from '../stores/store.verification.types';

const LIST_QUERY_KEYS = new Set([
  'search',
  'q',
  'verificationStatus',
  'verification_status',
  'active',
  'page',
  'pageSize',
  'page_size',
]);
const VERIFICATION_BODY_KEYS = new Set(['verificationStatus', 'verification_status', 'notes']);
const MAX_NOTES_LENGTH = 2000;

/**
 * Validates a verification status value.
 *
 * @param value - Raw status value.
 * @param fieldName - Field name used in error messages.
 * @returns Validated verification status name.
 */
export function parseVerificationStatusName(
  value: unknown,
  fieldName = 'verificationStatus',
): StoreVerificationStatusName {
  if (typeof value !== 'string') {
    throw validationError(`${fieldName} must be verified or unverified`);
  }

  const normalized = value.trim();

  if (normalized === STORE_VERIFICATION_VERIFIED || normalized === STORE_VERIFICATION_UNVERIFIED) {
    return normalized;
  }

  throw validationError(`${fieldName} must be verified or unverified`);
}

/**
 * Parses super-admin store list filters, search and pagination.
 *
 * @param query - Raw Express query object.
 * @returns Validated list input with pagination defaults.
 */
export function parseSuperAdminStoreListQuery(query: unknown): SuperAdminStoreListInput {
  const source = assertPlainObject(query);
  assertAllowedKeys(source, LIST_QUERY_KEYS);

  const searchField = readAliasedField(source, 'search', 'q');
  const verificationField = readAliasedField(source, 'verificationStatus', 'verification_status');
  const { page, pageSize } = parsePaginationFields(source);

  return {
    search: searchField.present ? parseOptionalSearchQuery(searchField.value) : undefined,
    active: parseOptionalBooleanQuery(source.active, 'active'),
    verificationStatus: verificationField.present
      ? parseVerificationStatusName(verificationField.value, 'verificationStatus')
      : undefined,
    page,
    pageSize,
  };
}

/**
 * Parses a strict verification update body.
 *
 * Unknown fields and invalid statuses are rejected with 400. Notes are
 * optional, normalized and stored as null when omitted or blank.
 *
 * @param payload - Raw request body.
 * @returns Validated verification status and notes.
 */
export function parseVerificationUpdateInput(payload: unknown): SuperAdminVerificationInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, VERIFICATION_BODY_KEYS);

  const statusField = readAliasedField(source, 'verificationStatus', 'verification_status');

  if (!statusField.present) {
    throw validationError('verificationStatus is required');
  }

  return {
    verificationStatus: parseVerificationStatusName(statusField.value, 'verificationStatus'),
    notes: normalizeOptionalText(source.notes, 'notes', MAX_NOTES_LENGTH),
  };
}
