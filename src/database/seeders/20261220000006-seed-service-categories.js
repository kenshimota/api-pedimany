'use strict';

const INITIAL_CATEGORY_NAMES = [
  'Manicura tradicional',
  'Semipermanente',
  'Acrílica',
  'Pedicura',
];

/**
 * Seeds the proposed initial service categories in an idempotent way.
 *
 * The names are proposals pending user validation and remain versioned in
 * this seeder so they can be adjusted with new migrations/seeders.
 *
 * @type {import('sequelize-cli').Seeder}
 */
module.exports = {
  /**
   * Inserts initial categories, ignoring names that already exist.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the categories are seeded.
   */
  async up(queryInterface) {
    const now = new Date();
    const rows = INITIAL_CATEGORY_NAMES.map((name) => ({
      name,
      active: true,
      created_at: now,
      updated_at: now,
    }));

    await queryInterface.bulkInsert('service_categories', rows, {
      ignoreDuplicates: true,
    });
  },

  /**
   * Removes the categories seeded by this seeder when unreferenced.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the seeded categories are removed.
   */
  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      'service_categories',
      { name: { [Sequelize.Op.in]: INITIAL_CATEGORY_NAMES } },
      {},
    );
  },
};
