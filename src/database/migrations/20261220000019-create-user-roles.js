'use strict';

/**
 * Creates the `user_roles` link table between users and roles.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Creates user_roles with foreign keys, unique pair and role index.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the table exists.
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('user_roles', {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      role_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'roles', key: 'id' },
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

    await queryInterface.addConstraint('user_roles', {
      fields: ['user_id', 'role_id'],
      type: 'unique',
      name: 'user_roles_user_id_role_id_unique',
    });

    await queryInterface.addIndex('user_roles', ['role_id'], {
      name: 'user_roles_role_id_idx',
    });
  },

  /**
   * Drops the user_roles table.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the table is dropped.
   */
  async down(queryInterface) {
    await queryInterface.dropTable('user_roles');
  },
};
