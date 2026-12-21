'use strict';

/**
 * Creates the store-scoped `rendered_services` table with payment snapshot
 * amounts and consistency checks.
 *
 * `appointment_id` is nullable; deleting an appointment sets it to null so the
 * rendered service history is preserved. The remaining references restrict
 * deletion of stores, clients, catalog services and payment statuses.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Creates the rendered_services table, foreign keys, checks and indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the table and constraints exist.
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('rendered_services', {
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
      appointment_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'appointments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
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
      price_cents: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      paid_amount_cents: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      payment_status_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'payment_statuses', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      issued_at: {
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
      'ALTER TABLE "rendered_services" ADD CONSTRAINT "rendered_services_price_cents_non_negative" ' +
        'CHECK ("price_cents" >= 0)',
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE "rendered_services" ADD CONSTRAINT "rendered_services_paid_amount_cents_non_negative" ' +
        'CHECK ("paid_amount_cents" >= 0)',
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE "rendered_services" ADD CONSTRAINT "rendered_services_paid_not_above_price_check" ' +
        'CHECK ("paid_amount_cents" <= "price_cents")',
    );

    await queryInterface.addIndex('rendered_services', ['store_id', 'issued_at'], {
      name: 'rendered_services_store_id_issued_at_idx',
    });
    await queryInterface.addIndex('rendered_services', ['client_id', 'issued_at'], {
      name: 'rendered_services_client_id_issued_at_idx',
    });
    await queryInterface.addIndex('rendered_services', ['appointment_id'], {
      name: 'rendered_services_appointment_id_idx',
    });
    await queryInterface.addIndex('rendered_services', ['service_id'], {
      name: 'rendered_services_service_id_idx',
    });
    await queryInterface.addIndex('rendered_services', ['payment_status_id'], {
      name: 'rendered_services_payment_status_id_idx',
    });
  },

  /**
   * Drops the rendered_services table and its constraints/indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the table is dropped.
   */
  async down(queryInterface) {
    await queryInterface.dropTable('rendered_services');
  },
};
