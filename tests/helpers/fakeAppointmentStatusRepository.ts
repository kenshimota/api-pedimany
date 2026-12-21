import type { AppointmentStatusRepository } from '../../src/appointments/appointment.status.repository';
import type { AppointmentStatusRecord } from '../../src/appointments/appointment.types';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');
const DEFAULT_STATUS_NAMES = ['requested', 'approved', 'completed', 'cancelled', 'no_show'];

/**
 * In-memory appointment status repository used to test routes without PostgreSQL.
 */
export class InMemoryAppointmentStatusRepository implements AppointmentStatusRepository {
  public readonly records = new Map<number, AppointmentStatusRecord>();
  private nextStatusId = 1;

  /**
   * Creates the fake repository seeded with the standard appointment statuses.
   */
  public constructor() {
    for (const name of DEFAULT_STATUS_NAMES) {
      this.seedStatus(name);
    }
  }

  /**
   * Seeds a status record into memory.
   *
   * @param name - Status name.
   * @param id - Optional explicit identifier.
   * @returns Seeded status record.
   */
  public seedStatus(name: string, id?: number): AppointmentStatusRecord {
    const statusId = id ?? this.nextStatusId;
    this.nextStatusId = Math.max(this.nextStatusId, statusId + 1);
    const record: AppointmentStatusRecord = {
      id: statusId,
      name,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.records.set(statusId, record);
    return { ...record };
  }

  /**
   * Resolves a status name synchronously for fake appointment records.
   *
   * @param id - Status identifier.
   * @returns Status name or undefined.
   */
  public resolveNameSync(id: number): string | undefined {
    return this.records.get(id)?.name;
  }

  /**
   * Finds a status name synchronously.
   *
   * @param name - Status name.
   * @returns Status record or undefined.
   */
  public findByNameSync(name: string): AppointmentStatusRecord | undefined {
    const found = [...this.records.values()].find((record) => record.name === name);
    return found ? { ...found } : undefined;
  }

  /**
   * Lists all statuses ordered by identifier.
   *
   * @returns Status records.
   */
  public async findAll(): Promise<AppointmentStatusRecord[]> {
    return [...this.records.values()]
      .sort((left, right) => left.id - right.id)
      .map((record) => ({ ...record }));
  }

  /**
   * Finds a status by identifier.
   *
   * @param id - Status identifier.
   * @returns Status record or null.
   */
  public async findById(id: number): Promise<AppointmentStatusRecord | null> {
    const record = this.records.get(id);
    return record ? { ...record } : null;
  }

  /**
   * Finds a status by name.
   *
   * @param name - Status name.
   * @returns Status record or null.
   */
  public async findByName(name: string): Promise<AppointmentStatusRecord | null> {
    return this.findByNameSync(name) ?? null;
  }
}
