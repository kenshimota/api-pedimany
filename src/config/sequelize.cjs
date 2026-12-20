const dotenv = require('dotenv');

dotenv.config({ quiet: true });

/**
 * Parses the PostgreSQL port used by the Sequelize CLI.
 *
 * @param {string | undefined} raw - Raw DB_PORT value.
 * @returns {number} Valid port number.
 */
function parsePort(raw) {
  const value = raw?.trim();

  if (!value) {
    return 5432;
  }

  const port = Number(value);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be an integer between 1 and 65535');
  }

  return port;
}

/**
 * Builds a single Sequelize CLI environment configuration from process.env.
 *
 * @returns {object} Sequelize CLI connection configuration.
 */
function buildConfig() {
  const sslValue = (process.env.DB_SSL || 'false').trim().toLowerCase();
  const useSsl = sslValue === 'true' || sslValue === '1';
  const common = {
    dialect: 'postgres',
    logging: false,
    define: {
      underscored: true,
      timestamps: true,
    },
    dialectOptions: useSsl ? { ssl: { require: true, rejectUnauthorized: true } } : {},
  };

  if (process.env.DATABASE_URL) {
    return {
      url: process.env.DATABASE_URL,
      ...common,
    };
  }

  const missing = ['DB_HOST', 'DB_NAME', 'DB_USER'].filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing database environment variables: ${missing.join(', ')}`);
  }

  return {
    host: process.env.DB_HOST,
    port: parsePort(process.env.DB_PORT),
    database: process.env.DB_NAME,
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    ...common,
  };
}

module.exports = {
  development: buildConfig(),
  test: buildConfig(),
  production: buildConfig(),
};
