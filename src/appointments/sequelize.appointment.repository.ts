import {
  Op,
  type ModelStatic,
  type Sequelize,
  type Transaction,
  type WhereOptions,
} from 'sequelize';
import { combineWhereConditions } from '../catalog/sequelize.catalog.filters';
import type { AppointmentStatus } from '../models/appointment-status.model';
import type { Appointment } from '../models/appointment.model';
import {
  AppointmentOverlapError,
  AppointmentStatusConflictError,
  type AppointmentRepository,
} from './appointment.repository';
import {
  APPOINTMENT_STATUS_NAME,
  type AppointmentListQuery,
  type AppointmentListRepositoryResult,
  type AppointmentRecord,
  type CreateAppointmentData,
  type UpdateAppointmentData,
} from './appointment.types';
import { buildAppointmentListWhere } from './sequelize.appointment.filters';
import { toAppointmentRecord, type AppointmentWithStatus } from './sequelize.appointment.mapper';

export interface SequelizeAppointmentRepositoryModels {
  Appointment: ModelStatic<Appointment>;
  AppointmentStatus: ModelStatic<AppointmentStatus>;
}

interface OverlapCheck {
  storeId: number;
  manicuristId: number;
  startsAt: Date;
  endsAt: Date;
  excludedId?: number;
  cancelledStatusId?: number;
}

/**
 * Sequelize implementation of the appointment repository.
 *
 * Overlap checks run inside a transaction protected by a PostgreSQL advisory
 * lock per store and manicurist, preventing concurrent double booking.
 */
export class SequelizeAppointmentRepository implements AppointmentRepository {
  /**
   * Creates a repository backed by appointment and status models.
   *
   * @param models - Appointment and appointment status models.
   */
  public constructor(private readonly models: SequelizeAppointmentRepositoryModels) {}

  /**
   * Persists a new appointment after an atomic overlap check.
   *
   * @param data - Normalized appointment fields.
   * @returns Created appointment record.
   */
  public async create(data: CreateAppointmentData): Promise<AppointmentRecord> {
    const sequelize = this.getSequelize();
    const created = await sequelize.transaction(async (transaction) => {
      await this.lockSchedule(data.storeId, data.manicuristId, transaction);
      const cancelledStatusId = await this.findCancelledStatusId(transaction);

      await this.assertNoOverlap(
        {
          storeId: data.storeId,
          manicuristId: data.manicuristId,
          startsAt: data.startsAt,
          endsAt: data.endsAt,
          cancelledStatusId,
        },
        transaction,
      );

      const instance = await this.models.Appointment.create(data, { transaction });
      return this.loadRecord(instance.id, transaction);
    });

    if (!created) {
      throw new Error('Created appointment could not be reloaded');
    }

    return created;
  }

  /**
   * Finds an appointment by primary key including its status name.
   *
   * @param id - Appointment identifier.
   * @returns Appointment record or null.
   */
  public async findById(id: number): Promise<AppointmentRecord | null> {
    return this.loadRecord(id);
  }

  /**
   * Lists appointments matching filters, scope and pagination.
   *
   * @param query - Filters, scope and pagination.
   * @returns Matching rows and total count.
   */
  public async findMany(query: AppointmentListQuery): Promise<AppointmentListRepositoryResult> {
    const where = buildAppointmentListWhere(query);
    const result = await this.models.Appointment.findAndCountAll({
      where,
      include: [{ model: this.models.AppointmentStatus, as: 'status', attributes: ['id', 'name'] }],
      limit: query.limit,
      offset: query.offset,
      order: [
        ['startsAt', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return {
      rows: result.rows.map((row) => toAppointmentRecord(row as AppointmentWithStatus)),
      count: result.count,
    };
  }

  /**
   * Updates an appointment with row locking, expected status guard and overlap
   * revalidation excluding the appointment itself.
   *
   * @param id - Appointment identifier.
   * @param data - Partial fields and optional expected status guard.
   * @returns Updated record or null when absent.
   */
  public async update(id: number, data: UpdateAppointmentData): Promise<AppointmentRecord | null> {
    const sequelize = this.getSequelize();

    return sequelize.transaction(async (transaction) => {
      const instance = await this.models.Appointment.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!instance) {
        return null;
      }

      if (data.expectedStatusId !== undefined && instance.statusId !== data.expectedStatusId) {
        throw new AppointmentStatusConflictError();
      }

      const nextManicuristId = data.manicuristId ?? instance.manicuristId;
      const nextStartsAt = data.startsAt ?? instance.startsAt;
      const nextEndsAt = data.endsAt ?? instance.endsAt;
      const lockIds = Array.from(new Set([instance.manicuristId, nextManicuristId])).sort(
        (left, right) => left - right,
      );

      for (const lockId of lockIds) {
        await this.lockSchedule(instance.storeId, lockId, transaction);
      }

      const cancelledStatusId = await this.findCancelledStatusId(transaction);
      await this.assertNoOverlap(
        {
          storeId: instance.storeId,
          manicuristId: nextManicuristId,
          startsAt: nextStartsAt,
          endsAt: nextEndsAt,
          excludedId: id,
          cancelledStatusId,
        },
        transaction,
      );

      const updatePayload: UpdateAppointmentData = { ...data };
      delete updatePayload.expectedStatusId;
      await instance.update(updatePayload, { transaction });

      return this.loadRecord(id, transaction);
    });
  }

  /**
   * Acquires a transaction-scoped advisory lock for a store and manicurist pair.
   *
   * @param storeId - Store identifier.
   * @param manicuristId - Manicurist identifier.
   * @param transaction - Active transaction.
   */
  private async lockSchedule(
    storeId: number,
    manicuristId: number,
    transaction: Transaction,
  ): Promise<void> {
    await this.getSequelize().query('SELECT pg_advisory_xact_lock($1, $2)', {
      bind: [storeId, manicuristId],
      transaction,
    });
  }

  /**
   * Returns the Sequelize instance bound to the appointment model.
   *
   * @returns Bound Sequelize instance.
   */
  private getSequelize(): Sequelize {
    const sequelize = this.models.Appointment.sequelize;

    if (!sequelize) {
      throw new Error('Appointment model is not bound to a Sequelize instance');
    }

    return sequelize;
  }

  /**
   * Resolves the identifier of the cancelled status used to ignore cancelled
   * appointments during overlap checks.
   *
   * @param transaction - Active transaction.
   * @returns Cancelled status identifier or undefined when not seeded.
   */
  private async findCancelledStatusId(transaction: Transaction): Promise<number | undefined> {
    const cancelled = await this.models.AppointmentStatus.findOne({
      where: { name: APPOINTMENT_STATUS_NAME.cancelled },
      transaction,
    });

    return cancelled?.id;
  }

  /**
   * Throws when another non-cancelled appointment overlaps the given interval.
   *
   * Intervals are treated as half-open `[starts_at, ends_at)`.
   *
   * @param check - Candidate interval and scope.
   * @param transaction - Active transaction.
   */
  private async assertNoOverlap(check: OverlapCheck, transaction: Transaction): Promise<void> {
    const conditions: WhereOptions[] = [
      {
        storeId: check.storeId,
        manicuristId: check.manicuristId,
        startsAt: { [Op.lt]: check.endsAt },
        endsAt: { [Op.gt]: check.startsAt },
      },
    ];

    if (check.excludedId !== undefined) {
      conditions.push({ id: { [Op.ne]: check.excludedId } });
    }
    if (check.cancelledStatusId !== undefined) {
      conditions.push({ statusId: { [Op.ne]: check.cancelledStatusId } });
    }

    const where = combineWhereConditions(conditions);
    const conflicting = await this.models.Appointment.findOne({ where, transaction });

    if (conflicting) {
      throw new AppointmentOverlapError();
    }
  }

  /**
   * Loads an appointment with its status association.
   *
   * @param id - Appointment identifier.
   * @param transaction - Optional active transaction.
   * @returns Appointment record or null.
   */
  private async loadRecord(
    id: number,
    transaction?: Transaction,
  ): Promise<AppointmentRecord | null> {
    const instance = await this.models.Appointment.findByPk(id, {
      include: [{ model: this.models.AppointmentStatus, as: 'status', attributes: ['id', 'name'] }],
      transaction,
    });

    return instance ? toAppointmentRecord(instance as AppointmentWithStatus) : null;
  }
}
