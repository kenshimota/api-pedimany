import {
  AppointmentOverlapError,
  AppointmentStatusConflictError,
  type AppointmentRepository,
} from '../../src/appointments/appointment.repository';
import type {
  AppointmentListQuery,
  AppointmentListRepositoryResult,
  AppointmentRecord,
  CreateAppointmentData,
  UpdateAppointmentData,
} from '../../src/appointments/appointment.types';
import type { InMemoryAppointmentStatusRepository } from './fakeAppointmentStatusRepository';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');
const UPDATED_DATE = new Date('2026-01-02T00:00:00.000Z');

export interface SeedAppointmentInput {
  id?: number;
  storeId: number;
  clientId: number;
  serviceId: number;
  manicuristId: number;
  requestedByUserId?: number;
  status?: string;
  approvedAt?: Date | null;
  approvedByUserId?: number | null;
  startsAt: Date;
  endsAt?: Date;
  notes?: string | null;
}

/**
 * In-memory appointment repository used to test routes and policies without PostgreSQL.
 */
export class InMemoryAppointmentRepository implements AppointmentRepository {
  public readonly records = new Map<number, AppointmentRecord>();
  private nextAppointmentId = 1;

  /**
   * Creates a fake repository backed by a status repository for name lookups.
   *
   * @param statusRepository - Fake appointment status repository.
   */
  public constructor(private readonly statusRepository: InMemoryAppointmentStatusRepository) {}

  /**
   * Seeds an appointment record directly into memory.
   *
   * @param input - Appointment fields to seed.
   * @returns Seeded appointment record.
   */
  public seedAppointment(input: SeedAppointmentInput): AppointmentRecord {
    const id = input.id ?? this.nextAppointmentId;
    this.nextAppointmentId = Math.max(this.nextAppointmentId, id + 1);
    const status = input.status ?? 'requested';
    const statusRecord = this.statusRepository.findByNameSync(status);

    if (!statusRecord) {
      throw new Error(`Unknown seeded status: ${status}`);
    }

    const startsAt = new Date(input.startsAt.getTime());
    const endsAt = input.endsAt
      ? new Date(input.endsAt.getTime())
      : new Date(startsAt.getTime() + 60 * 60_000);
    const record: AppointmentRecord = {
      id,
      storeId: input.storeId,
      clientId: input.clientId,
      serviceId: input.serviceId,
      manicuristId: input.manicuristId,
      requestedByUserId: input.requestedByUserId ?? 1,
      statusId: statusRecord.id,
      status,
      approvedAt: input.approvedAt ?? null,
      approvedByUserId: input.approvedByUserId ?? null,
      startsAt,
      endsAt,
      notes: input.notes ?? null,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.records.set(id, record);
    return { ...record };
  }

  /**
   * Persists a new appointment after checking overlaps.
   *
   * @param data - Normalized appointment fields.
   * @returns Created appointment record.
   */
  public async create(data: CreateAppointmentData): Promise<AppointmentRecord> {
    const status = this.statusRepository.resolveNameSync(data.statusId);

    if (!status) {
      throw new Error(`Unknown appointment status id: ${data.statusId}`);
    }

    this.assertNoOverlap(data.storeId, data.manicuristId, data.startsAt, data.endsAt);
    const record: AppointmentRecord = {
      id: this.nextAppointmentId,
      storeId: data.storeId,
      clientId: data.clientId,
      serviceId: data.serviceId,
      manicuristId: data.manicuristId,
      requestedByUserId: data.requestedByUserId,
      statusId: data.statusId,
      status,
      approvedAt: data.approvedAt,
      approvedByUserId: data.approvedByUserId,
      startsAt: new Date(data.startsAt.getTime()),
      endsAt: new Date(data.endsAt.getTime()),
      notes: data.notes,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.nextAppointmentId += 1;
    this.records.set(record.id, record);
    return { ...record };
  }

  /**
   * Finds an appointment by identifier.
   *
   * @param id - Appointment identifier.
   * @returns Appointment record or null.
   */
  public async findById(id: number): Promise<AppointmentRecord | null> {
    const record = this.records.get(id);
    return record ? { ...record } : null;
  }

  /**
   * Applies filters, scope, sorting and pagination in memory.
   *
   * @param query - Filters, scope and pagination.
   * @returns Matching rows and total count.
   */
  public async findMany(query: AppointmentListQuery): Promise<AppointmentListRepositoryResult> {
    const { filter, scope } = query;
    const filtered = [...this.records.values()]
      .filter((row) => filter.storeId === undefined || row.storeId === filter.storeId)
      .filter((row) => filter.clientId === undefined || row.clientId === filter.clientId)
      .filter(
        (row) => filter.manicuristId === undefined || row.manicuristId === filter.manicuristId,
      )
      .filter((row) => filter.statusId === undefined || row.statusId === filter.statusId)
      .filter(
        (row) =>
          filter.startsFrom === undefined || row.startsAt.getTime() >= filter.startsFrom.getTime(),
      )
      .filter(
        (row) =>
          filter.startsTo === undefined || row.startsAt.getTime() <= filter.startsTo.getTime(),
      )
      .filter((row) => this.matchesScope(row, scope))
      .sort(
        (left, right) => left.startsAt.getTime() - right.startsAt.getTime() || left.id - right.id,
      );

    return {
      rows: filtered
        .slice(query.offset, query.offset + query.limit)
        .map((record) => ({ ...record })),
      count: filtered.length,
    };
  }

  /**
   * Updates an appointment after expected-status and overlap checks.
   *
   * @param id - Appointment identifier.
   * @param data - Partial appointment fields.
   * @returns Updated record or null.
   */
  public async update(id: number, data: UpdateAppointmentData): Promise<AppointmentRecord | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    if (data.expectedStatusId !== undefined && existing.statusId !== data.expectedStatusId) {
      throw new AppointmentStatusConflictError();
    }

    const nextStatusId = data.statusId ?? existing.statusId;
    const status = this.statusRepository.resolveNameSync(nextStatusId);

    if (!status) {
      throw new Error(`Unknown appointment status id: ${nextStatusId}`);
    }

    const nextManicuristId = data.manicuristId ?? existing.manicuristId;
    const nextStartsAt = data.startsAt ?? existing.startsAt;
    const nextEndsAt = data.endsAt ?? existing.endsAt;
    this.assertNoOverlap(existing.storeId, nextManicuristId, nextStartsAt, nextEndsAt, id);

    const updated: AppointmentRecord = {
      ...existing,
      serviceId: data.serviceId ?? existing.serviceId,
      manicuristId: nextManicuristId,
      statusId: nextStatusId,
      status,
      approvedAt: data.approvedAt !== undefined ? data.approvedAt : existing.approvedAt,
      approvedByUserId:
        data.approvedByUserId !== undefined ? data.approvedByUserId : existing.approvedByUserId,
      startsAt: new Date(nextStartsAt.getTime()),
      endsAt: new Date(nextEndsAt.getTime()),
      notes: data.notes !== undefined ? data.notes : existing.notes,
      updatedAt: UPDATED_DATE,
    };
    this.records.set(id, updated);
    return { ...updated };
  }

  /**
   * Checks whether a row satisfies the repository scope restriction.
   *
   * @param row - Candidate appointment row.
   * @param scope - Scope restriction.
   * @returns True when the row is inside scope.
   */
  private matchesScope(row: AppointmentRecord, scope: AppointmentListQuery['scope']): boolean {
    if (!scope) {
      return true;
    }

    if (scope.unionScope && scope.storeId !== undefined && scope.clientIds !== undefined) {
      return row.storeId === scope.storeId || scope.clientIds.includes(row.clientId);
    }

    if (scope.storeId !== undefined && row.storeId !== scope.storeId) {
      return false;
    }

    if (scope.clientIds !== undefined && !scope.clientIds.includes(row.clientId)) {
      return false;
    }

    return true;
  }

  /**
   * Throws when a non-cancelled appointment overlaps the candidate interval.
   *
   * @param storeId - Candidate store.
   * @param manicuristId - Candidate manicurist.
   * @param startsAt - Candidate start instant.
   * @param endsAt - Candidate end instant.
   * @param excludedId - Appointment ignored during updates.
   */
  private assertNoOverlap(
    storeId: number,
    manicuristId: number,
    startsAt: Date,
    endsAt: Date,
    excludedId?: number,
  ): void {
    const conflicting = [...this.records.values()].some((row) => {
      if (row.id === excludedId || row.status === 'cancelled') {
        return false;
      }
      const sameSchedule = row.storeId === storeId && row.manicuristId === manicuristId;
      const overlaps =
        row.startsAt.getTime() < endsAt.getTime() && row.endsAt.getTime() > startsAt.getTime();
      return sameSchedule && overlaps;
    });

    if (conflicting) {
      throw new AppointmentOverlapError();
    }
  }
}
