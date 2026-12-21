import { HttpError } from '../errors/httpError';
import { APPOINTMENT_STATUS_NAME, type AppointmentRecord } from './appointment.types';

const GENERIC_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
  requested: [APPOINTMENT_STATUS_NAME.cancelled],
  approved: [
    APPOINTMENT_STATUS_NAME.completed,
    APPOINTMENT_STATUS_NAME.cancelled,
    APPOINTMENT_STATUS_NAME.noShow,
  ],
  completed: [],
  cancelled: [],
  no_show: [],
};

/**
 * Validates a generic status transition exposed by the status endpoint.
 *
 * Approval is intentionally excluded here and must use the approve endpoint
 * so the assigned manicurist check always applies.
 *
 * @param current - Current status name.
 * @param target - Requested target status name.
 * @throws HttpError 409 when the transition is not allowed.
 */
export function assertGenericStatusTransition(current: string, target: string): void {
  const allowed = GENERIC_STATUS_TRANSITIONS[current] ?? [];

  if (target === APPOINTMENT_STATUS_NAME.approved || !allowed.includes(target)) {
    throw new HttpError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Cannot change appointment status from ${current} to ${target}`,
    );
  }
}

/**
 * Validates that a requested appointment can be approved or rejected.
 *
 * @param appointment - Persisted appointment.
 * @param action - Lifecycle action label used in the error message.
 * @throws HttpError 409 when the appointment is not in `requested` status.
 */
export function assertRequestedStatus(appointment: AppointmentRecord, action: string): void {
  if (appointment.status !== APPOINTMENT_STATUS_NAME.requested) {
    throw new HttpError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Appointment cannot be ${action} from ${appointment.status} status`,
    );
  }
}
