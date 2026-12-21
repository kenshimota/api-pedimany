'use strict';

const INITIAL_ROLE_NAMES = ['admin', 'manicurist', 'client', 'super_admin'];

/**
 * Seeds the platform role catalog in an idempotent way.
 *
 * @type {import('sequelize-cli').Seeder}
 */
module.exports = {
  /**
   * Inserts roles, ignoring names that already exist.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the roles are seeded.
   */
  async up(queryInterface) {
    const now = new Date();
    const rows = INITIAL_ROLE_NAMES.map((name) => ({
      name,
      created_at: now,
      updated_at: now,
    }));

    await queryInterface.bulkInsert('roles', rows, {
      ignoreDuplicates: true,
    });
  },

  /**
   * Removes the roles seeded by this seeder.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the seeded roles are removed.
   */
  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      'roles',
      { name: { [Sequelize.Op.in]: INITIAL_ROLE_NAMES } },
      {},
    );
  },
};
