import type { ModelStatic } from 'sequelize';
import type { AppointmentStatus } from '../models/appointment-status.model';
import type { AppointmentStatusRepository } from './appointment.status.repository';
import type { AppointmentStatusRecord } from './appointment.types';

export interface SequelizeAppointmentStatusRepositoryModels {
  AppointmentStatus: ModelStatic<AppointmentStatus>;
}

/**
 * Converts a Sequelize appointment status instance into a plain record.
 *
 * @param instance - Persisted status instance.
 * @returns Plain status record.
 */
function toStatusRecord(instance: AppointmentStatus): AppointmentStatusRecord {
  return {
    id: instance.id,
    name: instance.name,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Sequelize implementation of the appointment status catalog repository.
 */
export class SequelizeAppointmentStatusRepository implements AppointmentStatusRepository {
  /**
   * Creates a repository backed by the appointment status model.
   *
   * @param models - Appointment status model.
   */
  public constructor(private readonly models: SequelizeAppointmentStatusRepositoryModels) {}

  /**
   * Lists all appointment statuses ordered by identifier.
   *
   * @returns Status records.
   */
  public async findAll(): Promise<AppointmentStatusRecord[]> {
    const rows = await this.models.AppointmentStatus.findAll({ order: [['id', 'ASC']] });
    return rows.map(toStatusRecord);
  }

  /**
   * Finds a status by primary key.
   *
   * @param id - Status identifier.
   * @returns Status record or null.
   */
  public async findById(id: number): Promise<AppointmentStatusRecord | null> {
    const instance = await this.models.AppointmentStatus.findByPk(id);
    return instance ? toStatusRecord(instance) : null;
  }

  /**
   * Finds a status by unique name.
   *
   * @param name - Status name.
   * @returns Status record or null.
   */
  public async findByName(name: string): Promise<AppointmentStatusRecord | null> {
    const instance = await this.models.AppointmentStatus.findOne({ where: { name } });
    return instance ? toStatusRecord(instance) : null;
  }
}
