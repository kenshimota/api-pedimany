'use strict';

/**
 * Creates the `store_verification_statuses` lookup table (no database enums).
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Creates the store_verification_statuses table and unique name constraint.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the table and constraint exist.
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('store_verification_statuses', {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addConstraint('store_verification_statuses', {
      fields: ['name'],
      type: 'unique',
      name: 'store_verification_statuses_name_unique',
    });
  },

  /**
   * Drops the store_verification_statuses table.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the table is dropped.
   */
  async down(queryInterface) {
    await queryInterface.dropTable('store_verification_statuses');
  },
};
