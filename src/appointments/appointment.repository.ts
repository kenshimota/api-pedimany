import type {
  AppointmentListQuery,
  AppointmentListRepositoryResult,
  AppointmentRecord,
  CreateAppointmentData,
  UpdateAppointmentData,
} from './appointment.types';

/**
 * Domain error raised when an appointment overlaps another active appointment
 * for the same store and manicurist.
 */
export class AppointmentOverlapError extends Error {
  /**
   * Creates an overlap conflict error.
   */
  constructor() {
    super('Appointment overlaps another appointment for the same manicurist');
    this.name = 'AppointmentOverlapError';
  }
}

/**
 * Domain error raised when an expected status no longer matches the stored
 * status, typically due to a concurrent transition.
 */
export class AppointmentStatusConflictError extends Error {
  /**
   * Creates a status conflict error.
   */
  constructor() {
    super('Appointment status changed concurrently');
    this.name = 'AppointmentStatusConflictError';
  }
}

export interface AppointmentRepository {
  /**
   * Persists a new appointment after checking overlaps for its store and
   * manicurist. Implementations should serialize the check and insert.
   *
   * @param data - Normalized appointment fields.
   * @returns Created appointment record including status name.
   */
  create(data: CreateAppointmentData): Promise<AppointmentRecord>;

  /**
   * Finds an appointment by primary key.
   *
   * @param id - Appointment identifier.
   * @returns Appointment record or null when absent.
   */
  findById(id: number): Promise<AppointmentRecord | null>;

  /**
   * Lists appointments matching filters, scope and pagination.
   *
   * @param query - Filters, role scope and pagination.
   * @returns Matching rows and total count.
   */
  findMany(query: AppointmentListQuery): Promise<AppointmentListRepositoryResult>;

  /**
   * Updates an appointment, revalidating overlaps and optional expected status.
   *
   * @param id - Appointment identifier.
   * @param data - Partial appointment fields and optional expected status guard.
   * @returns Updated appointment record or null when absent.
   */
  update(id: number, data: UpdateAppointmentData): Promise<AppointmentRecord | null>;
}
