import { validationError } from './client.normalization';

/**
 * Ensures a payload is a non-null, non-array object.
 *
 * @param value - Raw request payload.
 * @returns Plain object view of the payload.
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
 * @param source - Parsed request payload.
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
