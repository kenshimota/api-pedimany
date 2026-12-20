import { HttpError } from '../errors/httpError';

const MAX_FULL_NAME_LENGTH = 150;
const MAX_EMAIL_LENGTH = 150;
const MAX_NOTES_LENGTH = 5000;
const MAX_INTEGER_ID = 2_147_483_647;
const PHONE_ALLOWED_PATTERN = /^[+\d\s().-]+$/;
const PHONE_NORMALIZED_PATTERN = /^\+?\d{7,15}$/;
const PHONE_FORMATTING_PATTERN = /[\s().-]/g;
const EMAIL_PATTERN =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/**
 * Builds a safe 400 validation error.
 *
 * @param message - Safe description of the invalid input.
 * @returns HTTP 400 validation error.
 */
export function validationError(message: string): HttpError {
  return new HttpError(400, 'VALIDATION_ERROR', message);
}

/**
 * Trims and collapses whitespace in a required full name.
 *
 * @param value - Raw full name value.
 * @returns Normalized full name.
 */
export function normalizeFullName(value: unknown): string {
  if (typeof value !== 'string') {
    throw validationError('fullName is required');
  }

  const normalized = value.trim().replace(/\s+/g, ' ');

  if (!normalized) {
    throw validationError('fullName is required');
  }

  if (normalized.length > MAX_FULL_NAME_LENGTH) {
    throw validationError(`fullName must be at most ${MAX_FULL_NAME_LENGTH} characters`);
  }

  if (/[\u0000-\u001f\u007f]/.test(normalized)) {
    throw validationError('fullName contains invalid characters');
  }

  return normalized;
}

/**
 * Normalizes an optional text field, trims it and treats empty values as null.
 *
 * @param value - Raw field value.
 * @param fieldName - Field name used in error messages.
 * @param maxLength - Maximum allowed length after trimming.
 * @returns Trimmed text or null when absent/empty.
 */
function normalizeOptionalText(
  value: unknown,
  fieldName: string,
  maxLength: number,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw validationError(`${fieldName} must be a string or null`);
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.length > maxLength) {
    throw validationError(`${fieldName} must be at most ${maxLength} characters`);
  }

  return trimmed;
}

/**
 * Normalizes an optional email address to lowercase, treating empty as null.
 *
 * @param value - Raw email value.
 * @returns Normalized email or null when absent/empty.
 */
export function normalizeEmail(value: unknown): string | null {
  const trimmed = normalizeOptionalText(value, 'email', MAX_EMAIL_LENGTH);

  if (trimmed === null) {
    return null;
  }

  const normalized = trimmed.toLowerCase();

  if (!EMAIL_PATTERN.test(normalized)) {
    throw validationError('email must be a valid email address');
  }

  return normalized;
}

/**
 * Checks whether text only contains characters accepted in phone numbers.
 *
 * @param value - Trimmed candidate phone text.
 * @returns True when only digits, spaces, parentheses, dots, dashes or plus are used.
 */
export function hasAllowedPhoneCharacters(value: string): boolean {
  return PHONE_ALLOWED_PATTERN.test(value);
}

/**
 * Removes visual formatting characters from phone text.
 *
 * @param value - Phone text already validated for allowed characters.
 * @returns Phone text without spaces, parentheses, dots or dashes.
 */
export function stripPhoneFormatting(value: string): string {
  return value.replace(PHONE_FORMATTING_PATTERN, '');
}

/**
 * Normalizes a required phone number by removing formatting characters.
 *
 * @param value - Raw phone value.
 * @returns Normalized phone with optional leading plus and 7-15 digits.
 */
export function normalizePhone(value: unknown): string {
  if (typeof value !== 'string') {
    throw validationError('phone is required');
  }

  const trimmed = value.trim();

  if (!trimmed) {
    throw validationError('phone is required');
  }

  if (!hasAllowedPhoneCharacters(trimmed)) {
    throw validationError('phone contains invalid characters');
  }

  const normalized = stripPhoneFormatting(trimmed);

  if (!PHONE_NORMALIZED_PATTERN.test(normalized)) {
    throw validationError('phone must contain between 7 and 15 digits');
  }

  return normalized;
}

/**
 * Normalizes optional notes, treating empty strings as null.
 *
 * @param value - Raw notes value.
 * @returns Trimmed notes or null when absent/empty.
 */
export function normalizeNotes(value: unknown): string | null {
  const trimmed = normalizeOptionalText(value, 'notes', MAX_NOTES_LENGTH);

  if (trimmed === null) {
    return null;
  }

  if (trimmed.includes('\u0000')) {
    throw validationError('notes contains invalid characters');
  }

  return trimmed;
}

/**
 * Parses a positive PostgreSQL integer from a path, query or body value.
 *
 * @param value - Raw candidate value.
 * @param fieldName - Field name used in the error message.
 * @returns Positive integer within PostgreSQL int range.
 */
export function parsePositiveInteger(value: unknown, fieldName: string): number {
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw validationError(`${fieldName} must be a positive integer`);
  }

  const text = String(value).trim();

  if (!/^\d+$/.test(text)) {
    throw validationError(`${fieldName} must be a positive integer`);
  }

  const parsed = Number(text);

  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_INTEGER_ID) {
    throw validationError(`${fieldName} must be a positive integer`);
  }

  return parsed;
}
