import type { AuthenticatedActor } from '../auth/actor';
import { canManageStore, createForbiddenError, isStaffActor } from '../catalog/catalog.policy';
import { HttpError } from '../errors/httpError';
import {
  assertAppointmentAccess,
  assertCanApproveAppointment,
  assertCanRejectAppointment,
} from './appointment.policy';
import { assertGenericStatusTransition, assertRequestedStatus } from './appointment.transitions';
import type { AppointmentRepository } from './appointment.repository';
import type { AppointmentStatusRepository } from './appointment.status.repository';
import {
  createAppointmentNotFoundError,
  findStatusFromInput,
  requireStatusByName,
  rethrowAppointmentRepositoryError,
} from './appointment.support';
import { APPOINTMENT_STATUS_NAME, type AppointmentRecord, type Clock } from './appointment.types';
import { parseAppointmentId, parseChangeStatusInput } from './appointment.validation';

export interface AppointmentLifecycleDependencies {
  repository: AppointmentRepository;
  statusRepository: AppointmentStatusRepository;
  clock: Clock;
}

/**
 * Application service implementing appointment approval and status changes.
 */
export class AppointmentLifecycleService {
  /**
   * Creates a lifecycle service backed by injected dependencies.
   *
   * @param dependencies - Repositories and clock.
   */
  public constructor(private readonly dependencies: AppointmentLifecycleDependencies) {}

  /**
   * Approves a requested appointment. Only the assigned store manicurist may
   * approve it; any other actor receives 403.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Updated appointment record in `approved` status.
   */
  public async approve(actor: AuthenticatedActor, rawId: unknown): Promise<AppointmentRecord> {
    assertAppointmentAccess(actor);
    const id = parseAppointmentId(rawId);
    const appointment = await this.findOrThrow(id);
    assertCanApproveAppointment(actor, appointment);
    assertRequestedStatus(appointment, 'approved');
    const status = await requireStatusByName(
      this.dependencies.statusRepository,
      APPOINTMENT_STATUS_NAME.approved,
    );

    return this.applyTransition(id, appointment.statusId, {
      statusId: status.id,
      approvedAt: this.dependencies.clock(),
      approvedByUserId: actor.id,
    });
  }

  /**
   * Rejects a requested appointment by moving it to `cancelled`.
   *
   * Allowed for the assigned manicurist and staff with access to the store.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Updated appointment record in `cancelled` status.
   */
  public async reject(actor: AuthenticatedActor, rawId: unknown): Promise<AppointmentRecord> {
    assertAppointmentAccess(actor);
    const id = parseAppointmentId(rawId);
    const appointment = await this.findOrThrow(id);
    assertCanRejectAppointment(actor, appointment);
    assertRequestedStatus(appointment, 'rejected');
    const status = await requireStatusByName(
      this.dependencies.statusRepository,
      APPOINTMENT_STATUS_NAME.cancelled,
    );

    return this.applyTransition(id, appointment.statusId, { statusId: status.id });
  }

  /**
   * Changes an appointment status using the generic transition machine.
   *
   * Only staff with access to the appointment store may call this endpoint;
   * approval must use the dedicated approve endpoint.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @param payload - Raw request body with status name or statusId.
   * @returns Updated appointment record.
   */
  public async changeStatus(
    actor: AuthenticatedActor,
    rawId: unknown,
    payload: unknown,
  ): Promise<AppointmentRecord> {
    assertAppointmentAccess(actor);

    if (!isStaffActor(actor)) {
      throw createForbiddenError();
    }

    const id = parseAppointmentId(rawId);
    const appointment = await this.findOrThrow(id);

    if (!canManageStore(actor, appointment.storeId)) {
      throw createAppointmentNotFoundError();
    }

    const input = parseChangeStatusInput(payload);
    const target = await findStatusFromInput(this.dependencies.statusRepository, input);

    if (!target) {
      throw new HttpError(400, 'INVALID_STATUS', 'status is not valid');
    }

    assertGenericStatusTransition(appointment.status, target.name);

    return this.applyTransition(id, appointment.statusId, { statusId: target.id });
  }

  /**
   * Loads an appointment by id or throws 404.
   *
   * @param id - Appointment identifier.
   * @returns Appointment record.
   */
  private async findOrThrow(id: number): Promise<AppointmentRecord> {
    const appointment = await this.dependencies.repository.findById(id);

    if (!appointment) {
      throw createAppointmentNotFoundError();
    }

    return appointment;
  }

  /**
   * Applies a guarded status transition and maps repository conflicts.
   *
   * @param id - Appointment identifier.
   * @param expectedStatusId - Status required for the update to succeed.
   * @param data - Status and audit fields to persist.
   * @returns Updated appointment record.
   */
  private async applyTransition(
    id: number,
    expectedStatusId: number,
    data: {
      statusId: number;
      approvedAt?: Date | null;
      approvedByUserId?: number | null;
    },
  ): Promise<AppointmentRecord> {
    try {
      const updated = await this.dependencies.repository.update(id, {
        ...data,
        expectedStatusId,
      });

      if (!updated) {
        throw createAppointmentNotFoundError();
      }

      return updated;
    } catch (error) {
      rethrowAppointmentRepositoryError(error);
    }
  }
}
