'use strict';

const INITIAL_PAYMENT_METHOD_NAMES = ['cash', 'card', 'transfer'];

/**
 * Seeds the payment methods in an idempotent way.
 *
 * @type {import('sequelize-cli').Seeder}
 */
module.exports = {
  /**
   * Inserts payment methods, ignoring names that already exist.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the methods are seeded.
   */
  async up(queryInterface) {
    const now = new Date();
    const rows = INITIAL_PAYMENT_METHOD_NAMES.map((name) => ({
      name,
      created_at: now,
      updated_at: now,
    }));

    await queryInterface.bulkInsert('payment_methods', rows, {
      ignoreDuplicates: true,
    });
  },

  /**
   * Removes the payment methods seeded by this seeder.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the seeded methods are removed.
   */
  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      'payment_methods',
      { name: { [Sequelize.Op.in]: INITIAL_PAYMENT_METHOD_NAMES } },
      {},
    );
  },
};
