import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpError } from '../src/errors/httpError';
import {
  normalizeEmail,
  normalizeFullName,
  normalizeNotes,
  normalizePhone,
} from '../src/clients/client.normalization';
import { parseClientListQuery } from '../src/clients/client.list-query';
import {
  parseClientId,
  parseCreateClientInput,
  parseUpdateClientInput,
} from '../src/clients/client.validation';

/**
 * Asserts that a callback throws an HTTP validation error with a message fragment.
 *
 * @param callback - Function expected to throw.
 * @param fragment - Expected text inside the error message.
 */
function assertValidationError(callback: () => unknown, fragment: string): void {
  assert.throws(callback, (error: unknown) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 400);
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.ok(error.message.includes(fragment));
    return true;
  });
}

test('normalizePhone strips formatting and preserves optional leading plus', () => {
  assert.equal(normalizePhone('+52 (55) 1234-5678'), '+525512345678');
  assert.equal(normalizePhone('55 1234 5678'), '5512345678');
  assert.equal(normalizePhone(' 1234567 '), '1234567');
});

test('normalizePhone rejects empty, letters and out-of-range lengths', () => {
  assertValidationError(() => normalizePhone(''), 'phone is required');
  assertValidationError(() => normalizePhone('55-ABC-1234'), 'invalid characters');
  assertValidationError(() => normalizePhone('123456'), 'between 7 and 15 digits');
  assertValidationError(() => normalizePhone('1234567890123456'), 'between 7 and 15 digits');
});

test('normalizeEmail lowercases, trims and treats blank values as null', () => {
  assert.equal(normalizeEmail('  Ana.Perez@Example.COM '), 'ana.perez@example.com');
  assert.equal(normalizeEmail(''), null);
  assert.equal(normalizeEmail(null), null);
  assert.equal(normalizeEmail(undefined), null);
  assertValidationError(() => normalizeEmail('not-an-email'), 'valid email');
  assertValidationError(() => normalizeEmail(42), 'string or null');
});

test('normalizeFullName collapses spaces and rejects invalid values', () => {
  assert.equal(normalizeFullName('  Ana   María  '), 'Ana María');
  assertValidationError(() => normalizeFullName('   '), 'fullName is required');
  assertValidationError(() => normalizeFullName('x'.repeat(151)), 'at most 150');
});

test('normalizeNotes trims optional text and enforces limits', () => {
  assert.equal(normalizeNotes('  allergic to acetone  '), 'allergic to acetone');
  assert.equal(normalizeNotes('   '), null);
  assert.equal(normalizeNotes(null), null);
  assertValidationError(() => normalizeNotes('x'.repeat(5001)), 'at most 5000');
});

test('parseCreateClientInput accepts camelCase and snake_case aliases', () => {
  const camel = parseCreateClientInput({
    storeId: 3,
    fullName: ' Ana Pérez ',
    phone: '55-1234-5678',
    email: 'ANA@EXAMPLE.COM',
    notes: ' prefers mornings ',
  });

  assert.deepEqual(camel, {
    storeId: 3,
    fullName: 'Ana Pérez',
    phone: '5512345678',
    email: 'ana@example.com',
    notes: 'prefers mornings',
  });

  const snake = parseCreateClientInput({
    store_id: 4,
    full_name: 'Luz Gómez',
    phone: '12345678',
  });

  assert.deepEqual(snake, {
    storeId: 4,
    fullName: 'Luz Gómez',
    phone: '12345678',
    email: null,
    notes: null,
  });
});

test('parseCreateClientInput rejects unknown fields and duplicate aliases', () => {
  assertValidationError(
    () => parseCreateClientInput({ fullName: 'Ana', phone: '12345678', active: false }),
    'Unknown field',
  );
  assertValidationError(
    () => parseCreateClientInput({ storeId: 1, store_id: 1, fullName: 'Ana', phone: '12345678' }),
    'Use only one',
  );
});

test('parseUpdateClientInput requires at least one valid field and allows clearing nullables', () => {
  assertValidationError(() => parseUpdateClientInput({}), 'At least one field');
  assert.deepEqual(parseUpdateClientInput({ email: null, notes: ' ' }), {
    email: null,
    notes: null,
  });
  assert.deepEqual(parseUpdateClientInput({ full_name: ' Ana  Ruiz ', phone: '55 1234 5678' }), {
    fullName: 'Ana Ruiz',
    phone: '5512345678',
  });
});

test('parseClientListQuery applies defaults and validates pagination', () => {
  const defaults = parseClientListQuery({});
  assert.deepEqual(defaults, {
    storeId: undefined,
    search: undefined,
    active: undefined,
    page: 1,
    pageSize: 20,
  });

  const parsed = parseClientListQuery({
    store_id: '2',
    q: '  ana ',
    active: 'false',
    page: '2',
    page_size: '50',
  });
  assert.deepEqual(parsed, {
    storeId: 2,
    search: 'ana',
    active: false,
    page: 2,
    pageSize: 50,
  });

  assertValidationError(
    () => parseClientListQuery({ page: '0' }),
    'page must be a positive integer',
  );
  assertValidationError(
    () => parseClientListQuery({ page: '10001' }),
    'page must be between 1 and 10000',
  );
  assert.equal(parseClientListQuery({ page: '10000' }).page, 10000);
  assertValidationError(() => parseClientListQuery({ pageSize: '101' }), 'between 1 and 100');
  assertValidationError(() => parseClientListQuery({ active: 'maybe' }), 'true or false');
});

test('parseClientId accepts positive integers and rejects invalid values', () => {
  assert.equal(parseClientId('42'), 42);
  assertValidationError(() => parseClientId('0'), 'id must be a positive integer');
  assertValidationError(() => parseClientId('abc'), 'id must be a positive integer');
});
