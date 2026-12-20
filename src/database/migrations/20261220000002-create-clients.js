'use strict';

/**
 * Creates the `clients` table with per-store contact uniqueness.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Creates the clients table, unique constraints and store index.
   *
   * PostgreSQL treats NULL values as distinct in unique constraints, so
   * multiple clients without an email are allowed in the same store.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the table and constraints exist.
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('clients', {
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
      full_name: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      phone: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      email: {
        type: Sequelize.STRING(150),
        allowNull: true,
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true,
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

    await queryInterface.addConstraint('clients', {
      fields: ['store_id', 'phone'],
      type: 'unique',
      name: 'clients_store_id_phone_unique',
    });

    await queryInterface.addConstraint('clients', {
      fields: ['store_id', 'email'],
      type: 'unique',
      name: 'clients_store_id_email_unique',
    });

    await queryInterface.addIndex('clients', ['store_id'], {
      name: 'clients_store_id_idx',
    });
  },

  /**
   * Drops the clients table and its constraints/indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the table is dropped.
   */
  async down(queryInterface) {
    await queryInterface.dropTable('clients');
  },
};
