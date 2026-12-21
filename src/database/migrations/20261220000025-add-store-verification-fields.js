'use strict';

const VERIFICATION_STATUS_NAMES = ['unverified', 'verified'];

/**
 * Resolves the identifier of the `unverified` status, creating catalog rows
 * when the seeder has not run yet so existing stores can be backfilled.
 *
 * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
 * @returns {Promise<number>} Identifier of the `unverified` status.
 */
async function ensureUnverifiedStatusId(queryInterface) {
  const now = new Date();
  const rows = VERIFICATION_STATUS_NAMES.map((name) => ({
    name,
    created_at: now,
    updated_at: now,
  }));

  await queryInterface.bulkInsert('store_verification_statuses', rows, {
    ignoreDuplicates: true,
  });

  const [result] = await queryInterface.sequelize.query(
    "SELECT id FROM store_verification_statuses WHERE name = 'unverified' LIMIT 1",
  );
  const status = Array.isArray(result) ? result[0] : undefined;

  if (!status) {
    throw new Error('Could not resolve unverified store verification status');
  }

  return Number(status.id);
}

/**
 * Adds verification columns to `stores`, backfilling existing rows as
 * `unverified` with a database-level default.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  /**
   * Adds verification columns, backfills existing stores and adds the index.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @param {import('sequelize').Sequelize} Sequelize - Sequelize constructor.
   * @returns {Promise<void>} Resolves when the columns and index exist.
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('stores', 'verification_status_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'store_verification_statuses', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });
    await queryInterface.addColumn('stores', 'verified_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn('stores', 'verified_by_user_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });
    await queryInterface.addColumn('stores', 'verification_notes', {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    const unverifiedId = await ensureUnverifiedStatusId(queryInterface);
    await queryInterface.sequelize.query(
      'UPDATE "stores" SET "verification_status_id" = :statusId WHERE "verification_status_id" IS NULL',
      { replacements: { statusId: unverifiedId } },
    );
    await queryInterface.sequelize.query(
      `ALTER TABLE "stores" ALTER COLUMN "verification_status_id" SET DEFAULT ${unverifiedId}`,
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE "stores" ALTER COLUMN "verification_status_id" SET NOT NULL',
    );
    await queryInterface.addIndex('stores', ['verification_status_id', 'active'], {
      name: 'stores_verification_status_id_active_idx',
    });
  },

  /**
   * Removes the store verification columns and index.
   *
   * @param {import('sequelize').QueryInterface} queryInterface - Sequelize query interface.
   * @returns {Promise<void>} Resolves when the columns are removed.
   */
  async down(queryInterface) {
    await queryInterface.removeIndex('stores', 'stores_verification_status_id_active_idx');
    await queryInterface.removeColumn('stores', 'verification_notes');
    await queryInterface.removeColumn('stores', 'verified_by_user_id');
    await queryInterface.removeColumn('stores', 'verified_at');
    await queryInterface.removeColumn('stores', 'verification_status_id');
  },
};
