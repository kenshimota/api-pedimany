'use strict';

/**
 * Adds the pending appointment user foreign keys to `users(id)`.
 * Deletion is restricted so historical appointments and approvals are preserved.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Adds manicurist and requester/approver foreign keys plus missing indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the constraints and indexes exist.
   */
  async up(queryInterface) {
    await queryInterface.addConstraint('appointments', {
      fields: ['manicurist_id'],
      type: 'FOREIGN KEY',
      name: 'appointments_manicurist_id_fkey',
      references: { table: 'users', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });
    await queryInterface.addConstraint('appointments', {
      fields: ['requested_by_user_id'],
      type: 'FOREIGN KEY',
      name: 'appointments_requested_by_user_id_fkey',
      references: { table: 'users', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });
    await queryInterface.addConstraint('appointments', {
      fields: ['approved_by_user_id'],
      type: 'FOREIGN KEY',
      name: 'appointments_approved_by_user_id_fkey',
      references: { table: 'users', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });

    await queryInterface.addIndex('appointments', ['requested_by_user_id'], {
      name: 'appointments_requested_by_user_id_idx',
    });
    await queryInterface.addIndex('appointments', ['approved_by_user_id'], {
      name: 'appointments_approved_by_user_id_idx',
    });
  },

  /**
   * Removes the appointment user foreign keys and added indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the constraints and indexes are removed.
   */
  async down(queryInterface) {
    await queryInterface.removeIndex('appointments', 'appointments_approved_by_user_id_idx');
    await queryInterface.removeIndex('appointments', 'appointments_requested_by_user_id_idx');
    await queryInterface.removeConstraint('appointments', 'appointments_approved_by_user_id_fkey');
    await queryInterface.removeConstraint('appointments', 'appointments_requested_by_user_id_fkey');
    await queryInterface.removeConstraint('appointments', 'appointments_manicurist_id_fkey');
  },
};
