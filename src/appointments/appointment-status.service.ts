import type { AuthenticatedActor } from '../auth/actor';
import { assertAppointmentAccess } from './appointment.policy';
import type { AppointmentStatusRepository } from './appointment.status.repository';
import type { AppointmentStatusRecord } from './appointment.types';

/**
 * Application service exposing the read-only appointment status catalog.
 */
export class AppointmentStatusService {
  /**
   * Creates a status catalog service backed by a repository.
   *
   * @param repository - Appointment status repository.
   */
  public constructor(private readonly repository: AppointmentStatusRepository) {}

  /**
   * Lists appointment statuses for any authenticated appointment actor.
   *
   * @param actor - Authenticated actor.
   * @returns Status catalog records.
   */
  public async list(actor: AuthenticatedActor): Promise<AppointmentStatusRecord[]> {
    assertAppointmentAccess(actor);
    return this.repository.findAll();
  }
}
