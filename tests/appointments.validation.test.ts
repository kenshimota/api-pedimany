import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDateOnly, parseIsoDateTime } from '../src/appointments/appointment.dates';
import { HttpError } from '../src/errors/httpError';
import { parseAppointmentListQuery } from '../src/appointments/appointment.list-query';
import {
  parseAppointmentId,
  parseChangeStatusInput,
  parseCreateAppointmentInput,
  parseUpdateAppointmentInput,
} from '../src/appointments/appointment.validation';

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

test('appointment creation validation accepts aliases, UTC offsets and notes', () => {
  const parsed = parseCreateAppointmentInput({
    store_id: 2,
    client_id: 3,
    service_id: 4,
    manicurist_id: 5,
    starts_at: '2026-12-21T10:00:00-06:00',
    notes: '  uñas cortas  ',
  });

  assert.equal(parsed.storeId, 2);
  assert.equal(parsed.clientId, 3);
  assert.equal(parsed.serviceId, 4);
  assert.equal(parsed.manicuristId, 5);
  assert.equal(parsed.startsAt.toISOString(), '2026-12-21T16:00:00.000Z');
  assert.equal(parsed.notes, 'uñas cortas');

  const minimal = parseCreateAppointmentInput({
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    startsAt: '2026-12-21T15:00:00Z',
  });
  assert.equal(minimal.storeId, undefined);
  assert.equal(minimal.notes, null);
});

test('appointment creation validation rejects invalid fields and aliases', () => {
  const base = {
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    startsAt: '2026-12-21T15:00:00Z',
  };

  assertValidationError(() => parseCreateAppointmentInput({ ...base, clientId: 0 }), 'clientId');
  assertValidationError(() => parseCreateAppointmentInput({ ...base, clientId: '1' }), 'clientId');
  assertValidationError(
    () => parseCreateAppointmentInput({ ...base, serviceId: 1.5 }),
    'serviceId',
  );
  assertValidationError(
    () => parseCreateAppointmentInput({ ...base, manicuristId: -1 }),
    'manicurist',
  );
  assertValidationError(
    () => parseCreateAppointmentInput({ ...base, startsAt: '2026-12-21T15:00:00' }),
    'ISO-8601',
  );
  assertValidationError(
    () => parseCreateAppointmentInput({ ...base, startsAt: '2026-02-30T15:00:00Z' }),
    'valid date-time',
  );
  assertValidationError(
    () => parseCreateAppointmentInput({ ...base, notes: 'x'.repeat(5001) }),
    'at most 5000',
  );
  assertValidationError(
    () => parseCreateAppointmentInput({ ...base, storeId: 1, store_id: 1 }),
    'Use only one',
  );
  assertValidationError(
    () => parseCreateAppointmentInput({ ...base, extra: true }),
    'Unknown field',
  );
  assertValidationError(
    () => parseCreateAppointmentInput({ clientId: 1, serviceId: 1, manicuristId: 10 }),
    'startsAt is required',
  );
});

test('appointment update validation rejects store and client changes', () => {
  assert.deepEqual(
    parseUpdateAppointmentInput({
      service_id: 2,
      manicurist_id: 11,
      starts_at: '2026-12-22T10:00:00+02:00',
      notes: null,
    }),
    {
      serviceId: 2,
      manicuristId: 11,
      startsAt: new Date('2026-12-22T08:00:00.000Z'),
      notes: null,
    },
  );
  assertValidationError(() => parseUpdateAppointmentInput({}), 'At least one field');
  assertValidationError(() => parseUpdateAppointmentInput({ storeId: 1 }), 'Unknown field');
  assertValidationError(() => parseUpdateAppointmentInput({ client_id: 1 }), 'Unknown field');
  assertValidationError(() => parseUpdateAppointmentInput({ notes: 5 }), 'notes must be');
});

test('appointment list query validates filters, ranges and pagination', () => {
  assert.deepEqual(parseAppointmentListQuery({}), {
    storeId: undefined,
    clientId: undefined,
    manicuristId: undefined,
    status: undefined,
    statusId: undefined,
    date: undefined,
    from: undefined,
    to: undefined,
    page: 1,
    pageSize: 20,
  });

  const parsed = parseAppointmentListQuery({
    store_id: '1',
    clientId: '2',
    manicurist_id: '10',
    status: 'requested',
    date: '2026-12-21',
    page: '2',
    page_size: '5',
  });
  assert.equal(parsed.storeId, 1);
  assert.equal(parsed.clientId, 2);
  assert.equal(parsed.manicuristId, 10);
  assert.equal(parsed.status, 'requested');
  assert.equal(parsed.date?.toISOString(), '2026-12-21T00:00:00.000Z');
  assert.equal(parsed.page, 2);
  assert.equal(parsed.pageSize, 5);

  const ranged = parseAppointmentListQuery({
    from: '2026-12-21',
    to: '2026-12-22',
    statusId: '3',
  });
  assert.equal(ranged.from?.toISOString(), '2026-12-21T00:00:00.000Z');
  assert.equal(ranged.to?.toISOString(), '2026-12-22T23:59:59.999Z');
  assert.equal(ranged.statusId, 3);

  assertValidationError(
    () => parseAppointmentListQuery({ date: '2026-12-21', from: '2026-12-21' }),
    'either date',
  );
  assertValidationError(
    () => parseAppointmentListQuery({ status: 'requested', statusId: '1' }),
    'Use only one',
  );
  assertValidationError(
    () => parseAppointmentListQuery({ from: '2026-12-22', to: '2026-12-21' }),
    'before',
  );
  assertValidationError(() => parseAppointmentListQuery({ date: '2026-02-30' }), 'valid date');
  assertValidationError(() => parseAppointmentListQuery({ pageSize: '101' }), 'between 1 and 100');
  assertValidationError(() => parseAppointmentListQuery({ unknown: '1' }), 'Unknown field');
});

test('status change validation accepts name or id and date helpers parse strictly', () => {
  assert.deepEqual(parseChangeStatusInput({ status: ' cancelled ' }), { status: 'cancelled' });
  assert.deepEqual(parseChangeStatusInput({ status_id: 4 }), { statusId: 4 });
  assertValidationError(() => parseChangeStatusInput({}), 'status or statusId');
  assertValidationError(
    () => parseChangeStatusInput({ status: 'cancelled', statusId: 4 }),
    'Use only one',
  );
  assertValidationError(() => parseChangeStatusInput({ status: 4 }), 'status must be a string');

  assert.equal(parseAppointmentId('12'), 12);
  assertValidationError(() => parseAppointmentId('abc'), 'id must be a positive integer');
  assert.equal(parseDateOnly('2026-12-21', 'date').toISOString(), '2026-12-21T00:00:00.000Z');
  assertValidationError(() => parseDateOnly('2026-02-30', 'date'), 'valid date');
  assert.equal(
    parseIsoDateTime('2026-12-21T15:00:00+02:00', 'startsAt').toISOString(),
    '2026-12-21T13:00:00.000Z',
  );
});
