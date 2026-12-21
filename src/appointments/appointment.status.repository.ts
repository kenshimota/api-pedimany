import type { AppointmentStatusRecord } from './appointment.types';

export interface AppointmentStatusRepository {
  /**
   * Lists all appointment statuses.
   *
   * @returns Appointment statuses ordered by identifier.
   */
  findAll(): Promise<AppointmentStatusRecord[]>;

  /**
   * Finds an appointment status by primary key.
   *
   * @param id - Status identifier.
   * @returns Status record or null when absent.
   */
  findById(id: number): Promise<AppointmentStatusRecord | null>;

  /**
   * Finds an appointment status by its unique name.
   *
   * @param name - Status name.
   * @returns Status record or null when absent.
   */
  findByName(name: string): Promise<AppointmentStatusRecord | null>;
}
