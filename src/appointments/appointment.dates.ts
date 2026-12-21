import { validationError } from '../catalog/catalog.validation';

const ISO_DATE_TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|([+-])(\d{2}):(\d{2}))$/;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/**
 * Checks whether a year/month/day combination is a real calendar date.
 *
 * @param year - Four-digit year.
 * @param month - One-based month.
 * @param day - One-based day.
 * @returns True when the calendar date is valid.
 */
function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/**
 * Parses a strict YYYY-MM-DD date into UTC midnight.
 *
 * @param value - Raw date text.
 * @param fieldName - Field name used in error messages.
 * @returns Date at 00:00:00.000 UTC.
 */
export function parseDateOnly(value: unknown, fieldName: string): Date {
  if (typeof value !== 'string') {
    throw validationError(`${fieldName} must be a date (YYYY-MM-DD)`);
  }

  const match = DATE_ONLY_PATTERN.exec(value.trim());

  if (!match) {
    throw validationError(`${fieldName} must be a date (YYYY-MM-DD)`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!isValidCalendarDate(year, month, day)) {
    throw validationError(`${fieldName} must be a valid date`);
  }

  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Parses an ISO-8601 date-time with an explicit UTC offset into a Date.
 *
 * @param value - Raw date-time value.
 * @param fieldName - Field name used in error messages.
 * @returns Parsed instant normalized to UTC.
 */
export function parseIsoDateTime(value: unknown, fieldName: string): Date {
  if (typeof value !== 'string') {
    throw validationError(`${fieldName} must be an ISO-8601 date-time with timezone`);
  }

  const match = ISO_DATE_TIME_PATTERN.exec(value.trim());

  if (!match) {
    throw validationError(`${fieldName} must be an ISO-8601 date-time with timezone`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  const millisecond = match[7] === undefined ? 0 : Number(match[7].padEnd(3, '0'));

  if (!isValidCalendarDate(year, month, day) || hour > 23 || minute > 59 || second > 59) {
    throw validationError(`${fieldName} must be a valid date-time`);
  }

  let offsetMinutes = 0;

  if (match[8] !== 'Z') {
    const offsetHour = Number(match[10]);
    const offsetMinute = Number(match[11]);

    if (offsetHour > 23 || offsetMinute > 59) {
      throw validationError(`${fieldName} must have a valid timezone offset`);
    }

    offsetMinutes = (match[9] === '+' ? 1 : -1) * (offsetHour * 60 + offsetMinute);
  }

  const utcMillis =
    Date.UTC(year, month - 1, day, hour, minute, second, millisecond) - offsetMinutes * 60_000;

  return new Date(utcMillis);
}

/**
 * Parses a date query boundary accepting YYYY-MM-DD or full ISO date-time.
 *
 * Date-only strings represent the start or end of the UTC day depending on
 * the boundary role.
 *
 * @param value - Raw query value.
 * @param fieldName - Field name used in error messages.
 * @param boundary - Whether the bound is the start or the end of a range.
 * @returns Parsed UTC instant.
 */
export function parseDateBoundary(
  value: unknown,
  fieldName: string,
  boundary: 'start' | 'end',
): Date {
  if (typeof value === 'string' && DATE_ONLY_PATTERN.test(value.trim())) {
    const start = parseDateOnly(value, fieldName);
    return boundary === 'start' ? start : endOfUtcDay(start);
  }

  return parseIsoDateTime(value, fieldName);
}

/**
 * Computes the inclusive UTC end instant for a calendar day.
 *
 * @param dayStart - UTC midnight of the day.
 * @returns Last millisecond of that UTC day.
 */
export function endOfUtcDay(dayStart: Date): Date {
  return new Date(dayStart.getTime() + DAY_MS - 1);
}
