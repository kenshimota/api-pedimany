import { HttpError } from '../errors/httpError';

const MAX_INTEGER_ID = 2_147_483_647;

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
 * Ensures a payload or query object is a non-null, non-array object.
 *
 * @param value - Raw request payload or query.
 * @returns Plain object view of the value.
 */
export function assertPlainObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw validationError('Request body must be a JSON object');
  }

  return value as Record<string, unknown>;
}

/**
 * Rejects fields not explicitly allowed by an endpoint.
 *
 * @param source - Parsed request object.
 * @param allowed - Set of allowed field names.
 */
export function assertAllowedKeys(
  source: Record<string, unknown>,
  allowed: ReadonlySet<string>,
): void {
  for (const key of Object.keys(source)) {
    if (!allowed.has(key)) {
      throw validationError(`Unknown field: ${key}`);
    }
  }
}

/**
 * Reads a field that accepts either camelCase or snake_case naming.
 *
 * @param source - Parsed request object.
 * @param camelKey - camelCase field name.
 * @param snakeKey - snake_case field name.
 * @returns Whether the field is present and its raw value.
 */
export function readAliasedField(
  source: Record<string, unknown>,
  camelKey: string,
  snakeKey: string,
): { present: boolean; value: unknown } {
  const hasCamel = Object.prototype.hasOwnProperty.call(source, camelKey);
  const hasSnake = Object.prototype.hasOwnProperty.call(source, snakeKey);

  if (camelKey === snakeKey) {
    return { present: hasCamel, value: hasCamel ? source[camelKey] : undefined };
  }

  if (hasCamel && hasSnake) {
    throw validationError(`Use only one of ${camelKey} or ${snakeKey}`);
  }

  if (hasCamel) {
    return { present: true, value: source[camelKey] };
  }

  if (hasSnake) {
    return { present: true, value: source[snakeKey] };
  }

  return { present: false, value: undefined };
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

/**
 * Parses a strict JSON integer body field within the minimum and int range.
 *
 * @param value - Raw JSON body value.
 * @param fieldName - Field name used in error messages.
 * @param minimum - Minimum accepted integer value.
 * @param minimumDescription - Human-readable minimum description.
 * @returns Validated integer.
 */
export function parseBodyInteger(
  value: unknown,
  fieldName: string,
  minimum: number,
  minimumDescription: string,
): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw validationError(`${fieldName} must be an integer`);
  }

  if (value < minimum) {
    throw validationError(`${fieldName} must be ${minimumDescription}`);
  }

  if (value > MAX_INTEGER_ID) {
    throw validationError(`${fieldName} must be at most ${MAX_INTEGER_ID}`);
  }

  return value;
}

/**
 * Parses a strict boolean JSON body field.
 *
 * @param value - Raw JSON body value.
 * @param fieldName - Field name used in error messages.
 * @returns Validated boolean.
 */
export function parseBodyBoolean(value: unknown, fieldName: string): boolean {
  if (typeof value !== 'boolean') {
    throw validationError(`${fieldName} must be a boolean`);
  }

  return value;
}
