import { Sequelize, type Options } from 'sequelize';
import type { Env } from '../config/env';

/**
 * Builds the shared Sequelize options used by both URL and credential connections.
 *
 * @param env - Validated environment configuration.
 * @returns Base Sequelize options without credentials.
 */
function buildBaseOptions(env: Env): Options {
  return {
    dialect: 'postgres',
    logging: false,
    define: {
      underscored: true,
      timestamps: true,
    },
    dialectOptions: env.database.ssl ? { ssl: { require: true, rejectUnauthorized: true } } : {},
  };
}

/**
 * Creates the application Sequelize instance from validated environment variables.
 *
 * @param env - Validated environment configuration.
 * @returns Configured Sequelize instance.
 */
export function createSequelize(env: Env): Sequelize {
  const baseOptions = buildBaseOptions(env);

  if ('url' in env.database) {
    return new Sequelize(env.database.url, baseOptions);
  }

  return new Sequelize({
    ...baseOptions,
    host: env.database.host,
    port: env.database.port,
    database: env.database.name,
    username: env.database.user,
    password: env.database.password,
  });
}
