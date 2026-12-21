'use strict';

/**
 * Adds the pending `user_clients.user_id` foreign key to `users(id)`.
 * Existing unique pair and client index from issue #2 are preserved.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Adds the user_clients -> users foreign key without recreating the table.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the constraint exists.
   */
  async up(queryInterface) {
    await queryInterface.addConstraint('user_clients', {
      fields: ['user_id'],
      type: 'FOREIGN KEY',
      name: 'user_clients_user_id_fkey',
      references: { table: 'users', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    });
  },

  /**
   * Removes the user_clients -> users foreign key.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the constraint is removed.
   */
  async down(queryInterface) {
    await queryInterface.removeConstraint('user_clients', 'user_clients_user_id_fkey');
  },
};
