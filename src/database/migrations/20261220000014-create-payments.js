'use strict';

/**
 * Creates the immutable `payments` table applied to rendered services.
 *
 * Payments have no update or delete API endpoints; corrections require an
 * explicit audited flow. Deleting the parent rendered service or method is
 * restricted to preserve the payment ledger.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Creates the payments table, foreign keys, check and indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the table and constraints exist.
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('payments', {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      rendered_service_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'rendered_services', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      amount_cents: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      payment_method_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'payment_methods', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      paid_at: {
        type: Sequelize.DATE,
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

    await queryInterface.sequelize.query(
      'ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_cents_positive" ' +
        'CHECK ("amount_cents" > 0)',
    );

    await queryInterface.addIndex('payments', ['rendered_service_id', 'paid_at'], {
      name: 'payments_rendered_service_id_paid_at_idx',
    });
    await queryInterface.addIndex('payments', ['payment_method_id'], {
      name: 'payments_payment_method_id_idx',
    });
  },

  /**
   * Drops the payments table and its constraints/indexes.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the table is dropped.
   */
  async down(queryInterface) {
    await queryInterface.dropTable('payments');
  },
};
