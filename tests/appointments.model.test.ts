import assert from 'node:assert/strict';
import test from 'node:test';
import { Sequelize } from 'sequelize';
import { defineModels } from '../src/models';

test('appointment status and appointment models map tables, columns and associations', () => {
  const sequelize = new Sequelize({ dialect: 'postgres' });
  const models = defineModels(sequelize);
  const statusAttributes = models.AppointmentStatus.getAttributes();

  assert.equal(models.AppointmentStatus.getTableName(), 'appointment_statuses');
  assert.equal(statusAttributes.name?.type.toString({}), 'VARCHAR(50)');
  assert.equal(statusAttributes.name?.allowNull, false);
  assert.equal(statusAttributes.name?.unique, true);

  const appointmentAttributes = models.Appointment.getAttributes();
  assert.equal(models.Appointment.getTableName(), 'appointments');
  assert.equal(appointmentAttributes.storeId?.field, 'store_id');
  assert.equal(appointmentAttributes.storeId?.allowNull, false);
  assert.equal(appointmentAttributes.clientId?.field, 'client_id');
  assert.equal(appointmentAttributes.clientId?.allowNull, false);
  assert.equal(appointmentAttributes.serviceId?.field, 'service_id');
  assert.equal(appointmentAttributes.serviceId?.allowNull, false);
  assert.equal(appointmentAttributes.manicuristId?.field, 'manicurist_id');
  assert.equal(appointmentAttributes.manicuristId?.allowNull, false);
  assert.equal(appointmentAttributes.requestedByUserId?.field, 'requested_by_user_id');
  assert.equal(appointmentAttributes.requestedByUserId?.allowNull, false);
  assert.equal(appointmentAttributes.statusId?.field, 'status_id');
  assert.equal(appointmentAttributes.statusId?.allowNull, false);
  assert.equal(appointmentAttributes.approvedAt?.field, 'approved_at');
  assert.equal(appointmentAttributes.approvedAt?.allowNull, true);
  assert.equal(appointmentAttributes.approvedByUserId?.field, 'approved_by_user_id');
  assert.equal(appointmentAttributes.approvedByUserId?.allowNull, true);
  assert.equal(appointmentAttributes.startsAt?.field, 'starts_at');
  assert.equal(appointmentAttributes.startsAt?.allowNull, false);
  assert.equal(appointmentAttributes.endsAt?.field, 'ends_at');
  assert.equal(appointmentAttributes.endsAt?.allowNull, false);
  assert.equal(appointmentAttributes.notes?.allowNull, true);

  const rawAttributes = appointmentAttributes as unknown as Record<
    string,
    { field?: string } | undefined
  >;
  assert.equal(rawAttributes.createdAt?.field, 'created_at');
  assert.equal(rawAttributes.updatedAt?.field, 'updated_at');

  assert.ok(models.Appointment.associations.status);
  assert.ok(models.AppointmentStatus.associations.appointments);
  assert.ok(models.Appointment.associations.client);
  assert.ok(models.Appointment.associations.service);
});
