'use strict';

/**
 * Creates the store-scoped `services` catalog table.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Creates the services table, foreign keys, checks, unique constraint and indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the table and constraints exist.
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('services', {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      store_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'stores', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      category_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'service_categories', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      name: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      price_cents: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      duration_minutes: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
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

    await queryInterface.addConstraint('services', {
      fields: ['price_cents'],
      type: 'check',
      where: { price_cents: { [Sequelize.Op.gte]: 0 } },
      name: 'services_price_cents_non_negative',
    });

    await queryInterface.addConstraint('services', {
      fields: ['duration_minutes'],
      type: 'check',
      where: { duration_minutes: { [Sequelize.Op.gt]: 0 } },
      name: 'services_duration_minutes_positive',
    });

    await queryInterface.addConstraint('services', {
      fields: ['store_id', 'name'],
      type: 'unique',
      name: 'services_store_id_name_unique',
    });

    await queryInterface.addIndex('services', ['store_id', 'active'], {
      name: 'services_store_id_active_idx',
    });

    await queryInterface.addIndex('services', ['category_id'], {
      name: 'services_category_id_idx',
    });
  },

  /**
   * Drops the services table and its constraints/indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the table is dropped.
   */
  async down(queryInterface) {
    await queryInterface.dropTable('services');
  },
};
