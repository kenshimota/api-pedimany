'use strict';

const VERIFICATION_STATUS_NAMES = ['unverified', 'verified'];

/**
 * Seeds the store verification status catalog in an idempotent way.
 *
 * @type {import('sequelize-cli').Seeder}
 */
module.exports = {
  /**
   * Inserts verification statuses, ignoring names that already exist.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the statuses are seeded.
   */
  async up(queryInterface) {
    const now = new Date();
    const rows = VERIFICATION_STATUS_NAMES.map((name) => ({
      name,
      created_at: now,
      updated_at: now,
    }));

    await queryInterface.bulkInsert('store_verification_statuses', rows, {
      ignoreDuplicates: true,
    });
  },

  /**
   * Removes the verification statuses seeded by this seeder.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the seeded statuses are removed.
   */
  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      'store_verification_statuses',
      { name: { [Sequelize.Op.in]: VERIFICATION_STATUS_NAMES } },
      {},
    );
  },
};
