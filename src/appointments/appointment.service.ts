import { ROLE_CLIENT, type AuthenticatedActor } from '../auth/actor';
import { buildPagination, calculateOffset } from '../catalog/catalog.pagination';
import {
  canManageStore,
  createForbiddenError,
  hasRole,
  isStaffActor,
} from '../catalog/catalog.policy';
import type { ServiceRepository } from '../catalog/service.repository';
import type { ClientRepository } from '../clients/client.repository';
import { HttpError } from '../errors/httpError';
import type { StoreRepository } from '../stores/store.repository';
import type { ManicuristDirectory } from './manicurist.directory';
import {
  assertAppointmentAccess,
  canAccessAppointment,
  canEditAppointment,
  resolveAppointmentCreateMode,
  resolveAppointmentCreateStoreId,
  resolveAppointmentListScope,
} from './appointment.policy';
import { parseAppointmentListQuery } from './appointment.list-query';
import {
  assertManicuristInStore,
  assertStoreIsActive,
  loadClientForStore,
  loadServiceForStore,
} from './appointment.references';
import type { AppointmentRepository } from './appointment.repository';
import type { AppointmentStatusRepository } from './appointment.status.repository';
import {
  assertStartsAtNotInPast,
  calculateEndsAt,
  createAppointmentNotFoundError,
  requireStatusByName,
  resolveListStartRange,
  resolveListStatusId,
  rethrowAppointmentRepositoryError,
} from './appointment.support';
import {
  APPOINTMENT_STATUS_NAME,
  type AppointmentListResult,
  type AppointmentRecord,
  type Clock,
} from './appointment.types';
import {
  parseAppointmentId,
  parseCreateAppointmentInput,
  parseUpdateAppointmentInput,
} from './appointment.validation';

const EDITABLE_STATUSES: readonly string[] = ['requested', 'approved'];

export interface AppointmentServiceDependencies {
  repository: AppointmentRepository;
  statusRepository: AppointmentStatusRepository;
  clientRepository: ClientRepository;
  serviceRepository: ServiceRepository;
  storeRepository: StoreRepository;
  manicuristDirectory: ManicuristDirectory;
  clock: Clock;
}

/**
 * Application service implementing appointment creation, query and editing.
 */
export class AppointmentService {
  /**
   * Creates an appointment service backed by injected dependencies.
   *
   * @param dependencies - Repositories, directory port and clock.
   */
  public constructor(private readonly dependencies: AppointmentServiceDependencies) {}

  /**
   * Creates an appointment.
   *
   * Clients linked to the client record create `requested` appointments;
   * admin and store manicurist staff create already `approved` appointments,
   * recording the assigned manicurist as approver.
   *
   * @param actor - Authenticated actor.
   * @param payload - Raw request body.
   * @returns Created appointment record.
   */
  public async create(actor: AuthenticatedActor, payload: unknown): Promise<AppointmentRecord> {
    assertAppointmentAccess(actor);
    const input = parseCreateAppointmentInput(payload);
    const storeId = resolveAppointmentCreateStoreId(actor, input.storeId);
    await assertStoreIsActive(this.dependencies.storeRepository, storeId);
    const mode = resolveAppointmentCreateMode(actor, storeId);

    if (mode === 'client') {
      const isLinked = hasRole(actor, ROLE_CLIENT) && actor.clientIds.includes(input.clientId);

      if (!isLinked) {
        throw createForbiddenError();
      }
    }

    await loadClientForStore(this.dependencies.clientRepository, input.clientId, storeId);

    const service = await loadServiceForStore(
      this.dependencies.serviceRepository,
      input.serviceId,
      storeId,
      true,
    );
    await assertManicuristInStore(
      this.dependencies.manicuristDirectory,
      input.manicuristId,
      storeId,
    );
    assertStartsAtNotInPast(input.startsAt, this.dependencies.clock);

    const now = this.dependencies.clock();
    const isStaff = mode === 'staff';
    const statusName = isStaff
      ? APPOINTMENT_STATUS_NAME.approved
      : APPOINTMENT_STATUS_NAME.requested;
    const status = await requireStatusByName(this.dependencies.statusRepository, statusName);
    const endsAt = calculateEndsAt(input.startsAt, service.durationMinutes);

    try {
      return await this.dependencies.repository.create({
        storeId,
        clientId: input.clientId,
        serviceId: input.serviceId,
        manicuristId: input.manicuristId,
        requestedByUserId: actor.id,
        statusId: status.id,
        approvedAt: isStaff ? now : null,
        approvedByUserId: isStaff ? input.manicuristId : null,
        startsAt: input.startsAt,
        endsAt,
        notes: input.notes,
      });
    } catch (error) {
      rethrowAppointmentRepositoryError(error);
    }
  }

  /**
   * Lists appointments visible to the actor with validated filters and pagination.
   *
   * @param actor - Authenticated actor.
   * @param query - Raw Express query parameters.
   * @returns Paginated appointment list.
   */
  public async list(actor: AuthenticatedActor, query: unknown): Promise<AppointmentListResult> {
    assertAppointmentAccess(actor);
    const input = parseAppointmentListQuery(query);
    const scope = resolveAppointmentListScope(actor, {
      storeId: input.storeId,
      clientId: input.clientId,
    });
    const paginationBase = { page: input.page, pageSize: input.pageSize };

    if (scope.clientIds && scope.clientIds.length === 0 && !scope.unionScope) {
      return { data: [], pagination: { ...paginationBase, total: 0, totalPages: 0 } };
    }

    const statusId = await resolveListStatusId(this.dependencies.statusRepository, input);
    const range = resolveListStartRange(input);
    const result = await this.dependencies.repository.findMany({
      filter: {
        storeId: input.storeId,
        clientId: input.clientId,
        manicuristId: input.manicuristId,
        statusId,
        startsFrom: range.startsFrom,
        startsTo: range.startsTo,
      },
      scope,
      limit: input.pageSize,
      offset: calculateOffset(input.page, input.pageSize),
    });

    return {
      data: result.rows,
      pagination: buildPagination(input.page, input.pageSize, result.count),
    };
  }

  /**
   * Obtains an appointment detail when it is inside the actor scope.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Appointment record.
   */
  public async get(actor: AuthenticatedActor, rawId: unknown): Promise<AppointmentRecord> {
    assertAppointmentAccess(actor);
    const appointment = await this.dependencies.repository.findById(parseAppointmentId(rawId));

    if (!appointment || !canAccessAppointment(actor, appointment)) {
      throw createAppointmentNotFoundError();
    }

    return appointment;
  }

  /**
   * Updates service, manicurist, start time or notes of an appointment.
   *
   * Only admins and the manicurist currently assigned to the appointment may
   * edit. Store and client cannot be changed through this endpoint, and the
   * manicurist cannot be changed once the appointment is approved.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @param payload - Raw request body.
   * @returns Updated appointment record.
   */
  public async update(
    actor: AuthenticatedActor,
    rawId: unknown,
    payload: unknown,
  ): Promise<AppointmentRecord> {
    assertAppointmentAccess(actor);

    if (!isStaffActor(actor)) {
      throw createForbiddenError();
    }

    const id = parseAppointmentId(rawId);
    const existing = await this.dependencies.repository.findById(id);

    if (!existing || !canManageStore(actor, existing.storeId)) {
      throw createAppointmentNotFoundError();
    }

    if (!canEditAppointment(actor, existing)) {
      throw createForbiddenError();
    }

    if (!EDITABLE_STATUSES.includes(existing.status)) {
      throw new HttpError(
        409,
        'APPOINTMENT_NOT_EDITABLE',
        'Only requested or approved appointments can be edited',
      );
    }

    const input = parseUpdateAppointmentInput(payload);

    if (
      existing.status === APPOINTMENT_STATUS_NAME.approved &&
      input.manicuristId !== undefined &&
      input.manicuristId !== existing.manicuristId
    ) {
      throw new HttpError(
        409,
        'APPOINTMENT_MANICURIST_LOCKED',
        'Cannot change manicuristId of an approved appointment',
      );
    }

    const nextServiceId = input.serviceId ?? existing.serviceId;
    const nextManicuristId = input.manicuristId ?? existing.manicuristId;
    const nextStartsAt = input.startsAt ?? existing.startsAt;
    const service = await loadServiceForStore(
      this.dependencies.serviceRepository,
      nextServiceId,
      existing.storeId,
      input.serviceId !== undefined,
    );

    if (input.manicuristId !== undefined) {
      await assertManicuristInStore(
        this.dependencies.manicuristDirectory,
        nextManicuristId,
        existing.storeId,
      );
    }

    if (input.startsAt !== undefined) {
      assertStartsAtNotInPast(input.startsAt, this.dependencies.clock);
    }

    const endsAt = calculateEndsAt(nextStartsAt, service.durationMinutes);

    try {
      const updated = await this.dependencies.repository.update(id, {
        serviceId: nextServiceId,
        manicuristId: nextManicuristId,
        startsAt: nextStartsAt,
        endsAt,
        notes: input.notes !== undefined ? input.notes : existing.notes,
        expectedStatusId: existing.statusId,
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
