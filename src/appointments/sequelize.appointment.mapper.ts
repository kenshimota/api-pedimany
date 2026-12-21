import type { AppointmentStatus } from '../models/appointment-status.model';
import type { Appointment } from '../models/appointment.model';
import type { AppointmentRecord } from './appointment.types';

export type AppointmentWithStatus = Appointment & { status?: AppointmentStatus };

/**
 * Converts a Sequelize appointment instance with loaded status into a record.
 *
 * @param instance - Persisted appointment instance.
 * @returns Plain appointment record including status name.
 */
export function toAppointmentRecord(instance: AppointmentWithStatus): AppointmentRecord {
  if (!instance.status) {
    throw new Error('Appointment status association was not loaded');
  }

  return {
    id: instance.id,
    storeId: instance.storeId,
    clientId: instance.clientId,
    serviceId: instance.serviceId,
    manicuristId: instance.manicuristId,
    requestedByUserId: instance.requestedByUserId,
    statusId: instance.statusId,
    status: instance.status.name,
    approvedAt: instance.approvedAt,
    approvedByUserId: instance.approvedByUserId,
    startsAt: instance.startsAt,
    endsAt: instance.endsAt,
    notes: instance.notes,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}
