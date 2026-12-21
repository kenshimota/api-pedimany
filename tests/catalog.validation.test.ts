import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpError } from '../src/errors/httpError';
import {
  parseCreateServiceCategoryInput,
  parseServiceCategoryId,
  parseUpdateServiceCategoryInput,
} from '../src/catalog/category.validation';
import { parseServiceCategoryListQuery } from '../src/catalog/category.list-query';
import { parseServiceListQuery } from '../src/catalog/service.list-query';
import {
  parseCreateServiceInput,
  parseServiceId,
  parseUpdateServiceInput,
} from '../src/catalog/service.validation';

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

test('category validation normalizes names and rejects unknown or invalid fields', () => {
  assert.deepEqual(parseCreateServiceCategoryInput({ name: '  Manicura   tradicional ' }), {
    name: 'Manicura tradicional',
  });
  assert.deepEqual(parseUpdateServiceCategoryInput({ name: 'Uñas', active: false }), {
    name: 'Uñas',
    active: false,
  });
  assertValidationError(() => parseCreateServiceCategoryInput({ name: '' }), 'name is required');
  assertValidationError(
    () => parseCreateServiceCategoryInput({ name: 'x'.repeat(101) }),
    'at most 100',
  );
  assertValidationError(
    () => parseCreateServiceCategoryInput({ name: 'Uñas', active: true }),
    'Unknown field',
  );
  assertValidationError(() => parseUpdateServiceCategoryInput({}), 'At least one field');
  assertValidationError(
    () => parseUpdateServiceCategoryInput({ active: 'false' }),
    'active must be a boolean',
  );
  assert.equal(parseServiceCategoryId('12'), 12);
  assertValidationError(() => parseServiceCategoryId('0'), 'id must be a positive integer');
});

test('service validation accepts aliases, defaults description and enforces ranges', () => {
  assert.deepEqual(
    parseCreateServiceInput({
      store_id: 2,
      category_id: 3,
      name: '  Semi   permanente ',
      description: '  esmalte largo  ',
      price_cents: 0,
      duration_minutes: 30,
    }),
    {
      storeId: 2,
      categoryId: 3,
      name: 'Semi permanente',
      description: 'esmalte largo',
      priceCents: 0,
      durationMinutes: 30,
    },
  );

  assert.deepEqual(
    parseCreateServiceInput({
      categoryId: 1,
      name: 'Acrílica',
      priceCents: 25000,
      durationMinutes: 90,
    }),
    {
      storeId: undefined,
      categoryId: 1,
      name: 'Acrílica',
      description: null,
      priceCents: 25000,
      durationMinutes: 90,
    },
  );

  assertValidationError(
    () =>
      parseCreateServiceInput({
        categoryId: 1,
        name: 'Acrílica',
        priceCents: -1,
        durationMinutes: 30,
      }),
    'greater than or equal to 0',
  );
  assertValidationError(
    () =>
      parseCreateServiceInput({
        categoryId: 1,
        name: 'Acrílica',
        priceCents: 100,
        durationMinutes: 0,
      }),
    'greater than 0',
  );
  assertValidationError(
    () =>
      parseCreateServiceInput({
        categoryId: 1,
        name: 'Acrílica',
        priceCents: 100.5,
        durationMinutes: 30,
      }),
    'priceCents must be an integer',
  );
  assertValidationError(
    () =>
      parseCreateServiceInput({
        categoryId: 1,
        name: 'Acrílica',
        priceCents: '100',
        durationMinutes: 30,
      }),
    'priceCents must be an integer',
  );
  assertValidationError(
    () =>
      parseCreateServiceInput({
        categoryId: 1,
        name: 'Acrílica',
        priceCents: 100,
        durationMinutes: 30,
        active: false,
      }),
    'Unknown field',
  );
  assertValidationError(
    () =>
      parseCreateServiceInput({
        categoryId: 1,
        name: 'x'.repeat(151),
        priceCents: 1,
        durationMinutes: 1,
      }),
    'at most 150',
  );
  assertValidationError(
    () =>
      parseCreateServiceInput({
        categoryId: 1,
        name: 'A',
        description: 'x'.repeat(1001),
        priceCents: 1,
        durationMinutes: 1,
      }),
    'at most 1000',
  );
});

test('service update validation requires fields and allows clearing description', () => {
  assertValidationError(() => parseUpdateServiceInput({}), 'At least one field');
  assert.deepEqual(parseUpdateServiceInput({ description: null, active: false }), {
    description: null,
    active: false,
  });
  assert.deepEqual(parseUpdateServiceInput({ price_cents: 1200, duration_minutes: 45 }), {
    priceCents: 1200,
    durationMinutes: 45,
  });
  assertValidationError(() => parseUpdateServiceInput({ store_id: 1, storeId: 1 }), 'Use only one');
  assertValidationError(() => parseUpdateServiceInput({ active: 'false' }), 'boolean');
  assert.equal(parseServiceId('7'), 7);
  assertValidationError(() => parseServiceId('abc'), 'id must be a positive integer');
});

test('category and service list query parsers validate filters and pagination', () => {
  assert.deepEqual(parseServiceCategoryListQuery({}), {
    search: undefined,
    active: undefined,
    page: 1,
    pageSize: 20,
  });
  assert.deepEqual(parseServiceCategoryListQuery({ q: ' manicura ', active: 'false' }), {
    search: 'manicura',
    active: false,
    page: 1,
    pageSize: 20,
  });
  assertValidationError(() => parseServiceCategoryListQuery({ storeId: '1' }), 'Unknown field');

  assert.deepEqual(
    parseServiceListQuery({
      store_id: '2',
      categoryId: '3',
      q: ' semi ',
      active: 'true',
      page: '2',
      page_size: '10',
    }),
    {
      storeId: 2,
      categoryId: 3,
      search: 'semi',
      active: true,
      page: 2,
      pageSize: 10,
    },
  );
  assertValidationError(() => parseServiceListQuery({ storeId: '0' }), 'positive integer');
  assertValidationError(() => parseServiceListQuery({ pageSize: '101' }), 'between 1 and 100');
  assertValidationError(() => parseServiceListQuery({ active: 'maybe' }), 'true or false');
  assertValidationError(() => parseServiceListQuery({ unknown: '1' }), 'Unknown field');
});
