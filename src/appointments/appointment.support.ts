import { HttpError } from '../errors/httpError';
import { AppointmentOverlapError, AppointmentStatusConflictError } from './appointment.repository';
import type { AppointmentStatusRepository } from './appointment.status.repository';
import type { AppointmentStatusRecord, Clock, ListAppointmentsInput } from './appointment.types';
import { endOfUtcDay } from './appointment.dates';
import { validationError } from '../catalog/catalog.validation';

/**
 * Builds the appointment not-found error used to hide out-of-scope records.
 *
 * @returns HTTP 404 appointment not found error.
 */
export function createAppointmentNotFoundError(): HttpError {
  return new HttpError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found');
}

/**
 * Converts known appointment repository errors into safe HTTP errors.
 *
 * @param error - Error thrown by the repository.
 * @throws HttpError 409 for overlaps or concurrent status changes.
 */
export function rethrowAppointmentRepositoryError(error: unknown): never {
  if (error instanceof AppointmentOverlapError) {
    throw new HttpError(
      409,
      'APPOINTMENT_OVERLAP',
      'The manicurist already has another appointment in this time range',
    );
  }

  if (error instanceof AppointmentStatusConflictError) {
    throw new HttpError(
      409,
      'INVALID_STATUS_TRANSITION',
      'Appointment status changed concurrently',
    );
  }

  throw error;
}

/**
 * Loads an appointment status by name or fails with an internal error.
 *
 * A missing seeded status is a configuration problem and must not be exposed
 * as client input validation.
 *
 * @param repository - Appointment status repository.
 * @param name - Required status name.
 * @returns Status record.
 */
export async function requireStatusByName(
  repository: AppointmentStatusRepository,
  name: string,
): Promise<AppointmentStatusRecord> {
  const status = await repository.findByName(name);

  if (!status) {
    throw new Error(`Missing appointment status: ${name}`);
  }

  return status;
}

/**
 * Loads an appointment status from either a name or identifier input.
 *
 * @param repository - Appointment status repository.
 * @param input - Status name or identifier.
 * @returns Status record when found, otherwise null.
 */
export async function findStatusFromInput(
  repository: AppointmentStatusRepository,
  input: { status?: string; statusId?: number },
): Promise<AppointmentStatusRecord | null> {
  if (input.status !== undefined) {
    return repository.findByName(input.status);
  }

  if (input.statusId !== undefined) {
    return repository.findById(input.statusId);
  }

  return null;
}

/**
 * Calculates an appointment end instant from start and service duration.
 *
 * @param startsAt - Appointment start instant.
 * @param durationMinutes - Positive service duration in minutes.
 * @returns End instant in UTC.
 */
export function calculateEndsAt(startsAt: Date, durationMinutes: number): Date {
  return new Date(startsAt.getTime() + durationMinutes * 60_000);
}

/**
 * Rejects appointment start instants in the past using the injected clock.
 *
 * @param startsAt - Candidate start instant.
 * @param clock - Clock returning the current instant.
 */
export function assertStartsAtNotInPast(startsAt: Date, clock: Clock): void {
  if (startsAt.getTime() < clock().getTime()) {
    throw validationError('startsAt must not be in the past');
  }
}

/**
 * Resolves the status id filter from a status name or catalog identifier.
 *
 * @param statusRepository - Appointment status repository.
 * @param input - Parsed list input.
 * @returns Resolved status identifier or undefined when not filtered.
 */
export async function resolveListStatusId(
  statusRepository: AppointmentStatusRepository,
  input: ListAppointmentsInput,
): Promise<number | undefined> {
  if (input.status !== undefined) {
    const status = await statusRepository.findByName(input.status);

    if (!status) {
      throw new HttpError(400, 'INVALID_STATUS', 'status is not valid');
    }

    return status.id;
  }

  if (input.statusId !== undefined) {
    const status = await statusRepository.findById(input.statusId);

    if (!status) {
      throw new HttpError(400, 'INVALID_STATUS', 'statusId is not valid');
    }

    return status.id;
  }

  return undefined;
}

/**
 * Resolves the appointment start range from date or from/to filters.
 *
 * @param input - Parsed list input.
 * @returns Start range bounds in UTC.
 */
export function resolveListStartRange(input: ListAppointmentsInput): {
  startsFrom?: Date;
  startsTo?: Date;
} {
  if (input.date) {
    return { startsFrom: input.date, startsTo: endOfUtcDay(input.date) };
  }

  return { startsFrom: input.from, startsTo: input.to };
}
