import { ROLE_ADMIN, ROLE_CLIENT, ROLE_MANICURIST, type AuthenticatedActor } from '../auth/actor';
import {
  canManageStore,
  createForbiddenError,
  hasRole,
  resolveManicuristStoreId,
} from '../catalog/catalog.policy';
import { validationError } from '../catalog/catalog.validation';
import type { AppointmentListScope, AppointmentRecord } from './appointment.types';

const APPOINTMENT_ACCESS_ROLES = [ROLE_ADMIN, ROLE_MANICURIST, ROLE_CLIENT] as const;

export type AppointmentCreateMode = 'staff' | 'client';

/**
 * Ensures the actor has a role allowed to use appointment endpoints.
 *
 * @param actor - Authenticated actor.
 * @throws HttpError 403 when the actor has no appointment-related role.
 */
export function assertAppointmentAccess(actor: AuthenticatedActor): void {
  const allowed = APPOINTMENT_ACCESS_ROLES.some((role) => hasRole(actor, role));

  if (!allowed) {
    throw createForbiddenError();
  }
}

/**
 * Resolves the store assigned to a new appointment according to the actor.
 *
 * Admins may choose a store or use their own when present. Manicurists with a
 * store are restricted to it. Client-only actors must provide the store of the
 * linked client record.
 *
 * @param actor - Authenticated actor.
 * @param requestedStoreId - Optional store identifier from the request.
 * @returns Store identifier to persist.
 */
export function resolveAppointmentCreateStoreId(
  actor: AuthenticatedActor,
  requestedStoreId?: number,
): number {
  assertAppointmentAccess(actor);

  if (hasRole(actor, ROLE_ADMIN)) {
    if (requestedStoreId !== undefined) {
      return requestedStoreId;
    }
    if (actor.storeId !== null) {
      return actor.storeId;
    }
    throw validationError('storeId is required');
  }

  const isManicurist = hasRole(actor, ROLE_MANICURIST);
  const isClient = hasRole(actor, ROLE_CLIENT);

  if (isManicurist && (actor.storeId !== null || !isClient)) {
    return resolveManicuristStoreId(actor, requestedStoreId);
  }

  if (requestedStoreId === undefined) {
    throw validationError('storeId is required');
  }

  return requestedStoreId;
}

/**
 * Determines whether a creation is staff-approved or a client request.
 *
 * Staff creating for a store they manage gets an immediately approved
 * appointment; otherwise a client role creates a `requested` appointment.
 *
 * @param actor - Authenticated actor.
 * @param storeId - Resolved store identifier.
 * @returns Creation mode.
 */
export function resolveAppointmentCreateMode(
  actor: AuthenticatedActor,
  storeId: number,
): AppointmentCreateMode {
  if (hasRole(actor, ROLE_ADMIN)) {
    return 'staff';
  }

  if (hasRole(actor, ROLE_MANICURIST) && actor.storeId === storeId) {
    return 'staff';
  }

  if (hasRole(actor, ROLE_CLIENT)) {
    return 'client';
  }

  throw createForbiddenError();
}

/**
 * Resolves list filters enforced by the actor role and store scope.
 *
 * @param actor - Authenticated actor.
 * @param requested - Optional store/client filters from the query string.
 * @returns Effective scope restrictions.
 */
export function resolveAppointmentListScope(
  actor: AuthenticatedActor,
  requested: { storeId?: number; clientId?: number },
): AppointmentListScope {
  assertAppointmentAccess(actor);

  if (hasRole(actor, ROLE_ADMIN)) {
    return {};
  }

  const isManicurist = hasRole(actor, ROLE_MANICURIST);
  const isClient = hasRole(actor, ROLE_CLIENT);

  if (isManicurist && (actor.storeId !== null || !isClient)) {
    const storeId = resolveManicuristStoreId(actor, requested.storeId);
    const includesClientScope =
      isClient && requested.storeId === undefined && actor.clientIds.length > 0;

    return includesClientScope
      ? { storeId, clientIds: actor.clientIds, unionScope: true }
      : { storeId };
  }

  if (requested.clientId !== undefined && !actor.clientIds.includes(requested.clientId)) {
    throw createForbiddenError();
  }

  return { clientIds: actor.clientIds };
}

/**
 * Checks whether an actor may read a specific appointment.
 *
 * @param actor - Authenticated actor.
 * @param appointment - Persisted appointment.
 * @returns True when access is allowed.
 */
export function canAccessAppointment(
  actor: AuthenticatedActor,
  appointment: AppointmentRecord,
): boolean {
  if (hasRole(actor, ROLE_ADMIN)) {
    return true;
  }

  if (hasRole(actor, ROLE_MANICURIST) && actor.storeId === appointment.storeId) {
    return true;
  }

  return hasRole(actor, ROLE_CLIENT) && actor.clientIds.includes(appointment.clientId);
}

/**
 * Checks whether an actor may edit an appointment.
 *
 * Only admins and the manicurist currently assigned to the appointment (in
 * the same store) may reschedule it, change its service, notes or manicurist.
 *
 * @param actor - Authenticated actor.
 * @param appointment - Persisted appointment.
 * @returns True when the actor can edit the appointment.
 */
export function canEditAppointment(
  actor: AuthenticatedActor,
  appointment: AppointmentRecord,
): boolean {
  if (hasRole(actor, ROLE_ADMIN)) {
    return true;
  }

  return (
    hasRole(actor, ROLE_MANICURIST) &&
    actor.id === appointment.manicuristId &&
    actor.storeId === appointment.storeId
  );
}

/**
 * Ensures only the assigned manicurist can approve a request.
 *
 * Admins and other manicurists are explicitly rejected even for the same
 * store; client accounts are rejected too.
 *
 * @param actor - Authenticated actor.
 * @param appointment - Persisted appointment.
 * @throws HttpError 403 when the actor is not the assigned manicurist.
 */
export function assertCanApproveAppointment(
  actor: AuthenticatedActor,
  appointment: AppointmentRecord,
): void {
  const isAssignedManicurist =
    hasRole(actor, ROLE_MANICURIST) &&
    actor.id === appointment.manicuristId &&
    actor.storeId === appointment.storeId;

  if (!isAssignedManicurist) {
    throw createForbiddenError();
  }
}

/**
 * Ensures an actor can reject a requested appointment.
 *
 * The assigned store manicurist and any staff member with access to the
 * appointment store (admin or store manicurist) may reject it.
 *
 * @param actor - Authenticated actor.
 * @param appointment - Persisted appointment.
 * @throws HttpError 403 when the actor cannot reject the appointment.
 */
export function assertCanRejectAppointment(
  actor: AuthenticatedActor,
  appointment: AppointmentRecord,
): void {
  const isAssigned =
    hasRole(actor, ROLE_MANICURIST) &&
    actor.id === appointment.manicuristId &&
    actor.storeId === appointment.storeId;
  const isStoreStaff = canManageStore(actor, appointment.storeId);

  if (!isAssigned && !isStoreStaff) {
    throw createForbiddenError();
  }
}
