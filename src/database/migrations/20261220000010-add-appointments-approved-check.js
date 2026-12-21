'use strict';

/**
 * Adds the approved_by_user_id / manicurist_id invariant check to appointments.
 *
 * When an appointment is approved, the approver must be its assigned
 * manicurist; unapproved appointments keep approved_by_user_id null.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Adds the check constraint to the appointments table.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the constraint exists.
   */
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TABLE "appointments" ADD CONSTRAINT "appointments_approved_by_matches_manicurist_check" ' +
        'CHECK ("approved_by_user_id" IS NULL OR "approved_by_user_id" = "manicurist_id")',
    );
  },

  /**
   * Removes the check constraint from the appointments table.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the constraint is removed.
   */
  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_approved_by_matches_manicurist_check"',
    );
  },
};
