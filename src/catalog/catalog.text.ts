import { validationError } from './catalog.payload';

const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;

/**
 * Normalizes a required catalog name by trimming and collapsing whitespace.
 *
 * @param value - Raw name value.
 * @param fieldName - Field name used in error messages.
 * @param maxLength - Maximum accepted length after normalization.
 * @returns Normalized name.
 */
export function normalizeRequiredName(
  value: unknown,
  fieldName: string,
  maxLength: number,
): string {
  if (typeof value !== 'string') {
    throw validationError(`${fieldName} is required`);
  }

  const normalized = value.trim().replace(/\s+/g, ' ');

  if (!normalized) {
    throw validationError(`${fieldName} is required`);
  }

  if (normalized.length > maxLength) {
    throw validationError(`${fieldName} must be at most ${maxLength} characters`);
  }

  if (CONTROL_CHARACTER_PATTERN.test(normalized)) {
    throw validationError(`${fieldName} contains invalid characters`);
  }

  return normalized;
}

/**
 * Normalizes an optional text field, trimming it and treating empty as null.
 *
 * @param value - Raw field value.
 * @param fieldName - Field name used in error messages.
 * @param maxLength - Maximum accepted length after trimming.
 * @returns Trimmed text or null when absent/empty.
 */
export function normalizeOptionalText(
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

  if (trimmed.includes('\u0000')) {
    throw validationError(`${fieldName} contains invalid characters`);
  }

  return trimmed;
}
