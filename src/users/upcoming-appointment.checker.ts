import { Op, type ModelStatic } from 'sequelize';
import type { AppointmentStatus } from '../models/appointment-status.model';
import type { Appointment } from '../models/appointment.model';

export const ACTIVE_APPOINTMENT_STATUS_NAMES = [
  'requested',
  'time_proposed',
  'client_confirmed',
  'approved',
] as const;

export interface UpcomingAppointmentChecker {
  /**
   * Checks whether a user has future active appointments as manicurist.
   *
   * @param userId - Candidate manicurist user identifier.
   * @param now - Current instant.
   * @returns True when at least one future active appointment blocks deactivation.
   */
  hasFutureActiveAppointments(userId: number, now: Date): Promise<boolean>;
}

export interface SequelizeUpcomingAppointmentCheckerModels {
  Appointment: ModelStatic<Appointment>;
  AppointmentStatus: ModelStatic<AppointmentStatus>;
}

/**
 * Fail-closed-free default checker for isolated tests without appointments.
 */
export class NoUpcomingAppointmentsChecker implements UpcomingAppointmentChecker {
  /**
   * Reports no blocking upcoming appointments.
   *
   * @param _userId - Candidate manicurist user identifier.
   * @param _now - Current instant.
   * @returns Always false.
   */
  public async hasFutureActiveAppointments(_userId: number, _now: Date): Promise<boolean> {
    return false;
  }
}

/**
 * Sequelize implementation that blocks deactivation when future active
 * appointments remain assigned to the manicurist.
 */
export class SequelizeUpcomingAppointmentChecker implements UpcomingAppointmentChecker {
  /**
   * Creates a checker backed by appointment and status models.
   *
   * @param models - Appointment and appointment status models.
   */
  public constructor(private readonly models: SequelizeUpcomingAppointmentCheckerModels) {}

  /**
   * Checks for future appointments in active statuses assigned to the user.
   *
   * Active status names include the future workflow statuses even when they
   * are not seeded yet, covering the existing requested/approved ones.
   *
   * @param userId - Candidate manicurist user identifier.
   * @param now - Current instant.
   * @returns True when a matching appointment exists.
   */
  public async hasFutureActiveAppointments(userId: number, now: Date): Promise<boolean> {
    const found = await this.models.Appointment.findOne({
      where: {
        manicuristId: userId,
        startsAt: { [Op.gte]: now },
      },
      attributes: ['id'],
      include: [
        {
          model: this.models.AppointmentStatus,
          as: 'status',
          attributes: [],
          where: { name: { [Op.in]: [...ACTIVE_APPOINTMENT_STATUS_NAMES] } },
          required: true,
        },
      ],
    });

    return found !== null;
  }
}
