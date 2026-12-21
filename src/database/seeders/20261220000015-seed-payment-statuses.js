'use strict';

const INITIAL_PAYMENT_STATUS_NAMES = ['unpaid', 'partial', 'paid'];

/**
 * Seeds the payment statuses in an idempotent way.
 *
 * @type {import('sequelize-cli').Seeder}
 */
module.exports = {
  /**
   * Inserts payment statuses, ignoring names that already exist.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the statuses are seeded.
   */
  async up(queryInterface) {
    const now = new Date();
    const rows = INITIAL_PAYMENT_STATUS_NAMES.map((name) => ({
      name,
      created_at: now,
      updated_at: now,
    }));

    await queryInterface.bulkInsert('payment_statuses', rows, {
      ignoreDuplicates: true,
    });
  },

  /**
   * Removes the payment statuses seeded by this seeder.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the seeded statuses are removed.
   */
  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      'payment_statuses',
      { name: { [Sequelize.Op.in]: INITIAL_PAYMENT_STATUS_NAMES } },
      {},
    );
  },
};
