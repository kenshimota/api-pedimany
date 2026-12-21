import { normalizeOptionalText, validationError } from '../catalog/catalog.validation';

const MAX_INTEGER_ID = 2_147_483_647;
const MAX_NOTES_LENGTH = 5000;
const MAX_STATUS_NAME_LENGTH = 50;

/**
 * Parses a strict JSON positive integer body field.
 *
 * @param value - Raw JSON body value.
 * @param fieldName - Field name used in error messages.
 * @returns Validated positive integer.
 */
export function parseBodyPositiveInteger(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw validationError(`${fieldName} must be a positive integer`);
  }

  if (value < 1 || value > MAX_INTEGER_ID) {
    throw validationError(`${fieldName} must be a positive integer`);
  }

  return value;
}

/**
 * Normalizes optional appointment notes, treating empty strings as null.
 *
 * @param value - Raw notes value.
 * @returns Trimmed notes or null when absent/empty.
 */
export function normalizeAppointmentNotes(value: unknown): string | null {
  return normalizeOptionalText(value, 'notes', MAX_NOTES_LENGTH);
}

/**
 * Normalizes an appointment status name filter or target.
 *
 * @param value - Raw status name.
 * @returns Trimmed status name.
 */
export function normalizeStatusName(value: unknown): string {
  if (typeof value !== 'string') {
    throw validationError('status must be a string');
  }

  const trimmed = value.trim();

  if (!trimmed) {
    throw validationError('status is required');
  }

  if (trimmed.length > MAX_STATUS_NAME_LENGTH) {
    throw validationError(`status must be at most ${MAX_STATUS_NAME_LENGTH} characters`);
  }

  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw validationError('status contains invalid characters');
  }

  return trimmed;
}
