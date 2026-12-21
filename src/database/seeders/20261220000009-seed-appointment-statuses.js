'use strict';

const INITIAL_STATUS_NAMES = ['requested', 'approved', 'completed', 'cancelled', 'no_show'];

/**
 * Seeds the appointment statuses in an idempotent way.
 *
 * @type {import('sequelize-cli').Seeder}
 */
module.exports = {
  /**
   * Inserts appointment statuses, ignoring names that already exist.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the statuses are seeded.
   */
  async up(queryInterface) {
    const now = new Date();
    const rows = INITIAL_STATUS_NAMES.map((name) => ({
      name,
      created_at: now,
      updated_at: now,
    }));

    await queryInterface.bulkInsert('appointment_statuses', rows, {
      ignoreDuplicates: true,
    });
  },

  /**
   * Removes the appointment statuses seeded by this seeder.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the seeded statuses are removed.
   */
  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      'appointment_statuses',
      { name: { [Sequelize.Op.in]: INITIAL_STATUS_NAMES } },
      {},
    );
  },
};
