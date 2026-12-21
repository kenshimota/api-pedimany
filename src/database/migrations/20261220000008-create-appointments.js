'use strict';

/**
 * Creates the store-scoped `appointments` table.
 *
 * `manicurist_id`, `requested_by_user_id` and `approved_by_user_id` remain
 * integer columns without foreign keys to `users` until issue #6 creates the
 * `users` table; #6 must add those foreign keys.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Creates the appointments table, foreign keys, checks and indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the table and constraints exist.
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('appointments', {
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
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      service_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'services', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      manicurist_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      requested_by_user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      status_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'appointment_statuses', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      approved_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      approved_by_user_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      starts_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      ends_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true,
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

    await queryInterface.sequelize.query(
      'ALTER TABLE "appointments" ADD CONSTRAINT "appointments_time_range_check" ' +
        'CHECK ("ends_at" > "starts_at")',
    );

    await queryInterface.addIndex('appointments', ['store_id', 'starts_at'], {
      name: 'appointments_store_id_starts_at_idx',
    });

    await queryInterface.addIndex('appointments', ['manicurist_id', 'starts_at'], {
      name: 'appointments_manicurist_id_starts_at_idx',
    });

    await queryInterface.addIndex('appointments', ['client_id', 'starts_at'], {
      name: 'appointments_client_id_starts_at_idx',
    });

    await queryInterface.addIndex('appointments', ['status_id'], {
      name: 'appointments_status_id_idx',
    });
  },

  /**
   * Drops the appointments table and its constraints/indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the table is dropped.
   */
  async down(queryInterface) {
    await queryInterface.dropTable('appointments');
  },
};
