import type { UpcomingAppointmentChecker } from '../../src/users/upcoming-appointment.checker';

/**
 * In-memory upcoming appointment checker for deactivation tests.
 */
export class InMemoryUpcomingAppointmentChecker implements UpcomingAppointmentChecker {
  private readonly blockedUsers = new Set<number>();

  /**
   * Marks a user as having future active appointments.
   *
   * @param userId - User identifier.
   */
  public block(userId: number): void {
    this.blockedUsers.add(userId);
  }

  /**
   * Reports whether the user was marked as blocked.
   *
   * @param userId - User identifier.
   * @param _now - Current instant.
   * @returns True when marked as blocked.
   */
  public async hasFutureActiveAppointments(userId: number, _now: Date): Promise<boolean> {
    return this.blockedUsers.has(userId);
  }
}
