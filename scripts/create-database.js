'use strict';

const { Sequelize } = require('sequelize');
const configs = require('../src/config/sequelize.cjs');

const ALREADY_EXISTS_CODE = '42P04';
const MAINTENANCE_DATABASE = 'postgres';

/**
 * Resolves the Sequelize CLI configuration for the active Node environment.
 *
 * @returns {object} Sequelize connection configuration.
 */
function resolveConfig() {
  const environment = process.env.NODE_ENV || 'development';
  return configs[environment] || configs.development;
}

/**
 * Builds the shared Sequelize options for the administrative connection.
 *
 * @param {object} config - Sequelize CLI configuration.
 * @returns {object} Common Sequelize options.
 */
function buildCommonOptions(config) {
  return {
    dialect: config.dialect,
    logging: false,
    dialectOptions: config.dialectOptions,
  };
}

/**
 * Builds the administrative connection pointing to the maintenance database.
 *
 * @param {object} config - Sequelize CLI configuration.
 * @returns {{ admin: Sequelize, database: string }} Admin connection and target database name.
 */
function buildAdminConnection(config) {
  const options = buildCommonOptions(config);

  if (config.url) {
    const parsed = new URL(config.url);
    const database = parsed.pathname.replace(/^\//, '');
    parsed.pathname = `/${MAINTENANCE_DATABASE}`;
    return { admin: new Sequelize(parsed.toString(), options), database };
  }

  return {
    admin: new Sequelize({
      ...options,
      host: config.host,
      port: config.port,
      database: MAINTENANCE_DATABASE,
      username: config.username,
      password: config.password,
    }),
    database: config.database,
  };
}

/**
 * Creates the configured database when it does not exist yet.
 *
 * @param {object} [config] - Database configuration; defaults to the environment config.
 * @returns {Promise<boolean>} True when the database was created, false when it already existed.
 */
async function createDatabaseIfMissing(config = resolveConfig()) {
  const { admin, database } = buildAdminConnection(config);

  try {
    await admin.getQueryInterface().createDatabase(database);
    return true;
  } catch (error) {
    if (error.original?.code === ALREADY_EXISTS_CODE) {
      return false;
    }
    throw error;
  } finally {
    await admin.close();
  }
}

/**
 * Runs the database creation check as a command-line script.
 *
 * @returns {Promise<void>} Resolves after the database check completes.
 */
async function main() {
  const created = await createDatabaseIfMissing();
  console.log(created ? 'Database created.' : 'Database already exists.');
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}

module.exports = { createDatabaseIfMissing };
