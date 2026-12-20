'use strict';

/**
 * Creates the `user_clients` link table between client accounts and client
 * records. The `user_id` foreign key to `users(id)` is added by issue #6,
 * which owns the `users` table.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Creates the user_clients table, unique link constraint and client index.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the table and constraints exist.
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('user_clients', {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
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

    await queryInterface.addConstraint('user_clients', {
      fields: ['user_id', 'client_id'],
      type: 'unique',
      name: 'user_clients_user_id_client_id_unique',
    });

    await queryInterface.addIndex('user_clients', ['client_id'], {
      name: 'user_clients_client_id_idx',
    });
  },

  /**
   * Drops the user_clients table.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the table is dropped.
   */
  async down(queryInterface) {
    await queryInterface.dropTable('user_clients');
  },
};
