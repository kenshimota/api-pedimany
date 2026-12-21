'use strict';

const bcrypt = require('bcryptjs');
const { Sequelize } = require('sequelize');
const {
  normalizeEmail,
  promptEmail,
  promptHidden,
  promptPassword,
  validatePassword,
} = require('./super-admin.prompts');

const BCRYPT_ROUNDS = 10;
const ROLE_SUPER_ADMIN = 'super_admin';
const DEFAULT_FULL_NAME = 'Super Administrador';

/**
 * Resolves the Sequelize CLI configuration for the active Node environment.
 *
 * @returns {object} Sequelize connection configuration.
 */
function resolveConfig() {
  const configs = require('../src/config/sequelize.cjs');
  const environment = process.env.NODE_ENV || 'development';
  return configs[environment] || configs.development;
}

/**
 * Creates a Sequelize connection from the Sequelize CLI configuration.
 *
 * @param {object} [config] - Database configuration; defaults to the environment config.
 * @returns {Sequelize} Configured Sequelize instance.
 */
function createSequelize(config = resolveConfig()) {
  const options = {
    dialect: config.dialect,
    logging: false,
    dialectOptions: config.dialectOptions,
  };

  if (config.url) {
    return new Sequelize(config.url, options);
  }

  return new Sequelize({
    ...options,
    host: config.host,
    port: config.port,
    database: config.database,
    username: config.username,
    password: config.password,
  });
}

/**
 * Creates an active super_admin user with its role link in a transaction.
 *
 * The role row is ensured first so the command also works when the roles
 * seeder has not populated the catalog yet.
 *
 * @param {Sequelize} sequelize - Database connection.
 * @param {{ email: string, password: string }} credentials - Administrator credentials.
 * @returns {Promise<{ id: number, email: string, role: string }>} Created user summary.
 */
async function createSuperAdmin(sequelize, credentials) {
  const email = normalizeEmail(credentials.email);
  const password = validatePassword(credentials.password);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  return sequelize.transaction(async (transaction) => {
    await sequelize.query(
      `INSERT INTO roles (name, created_at, updated_at)
       VALUES (:role, NOW(), NOW())
       ON CONFLICT (name) DO NOTHING`,
      { replacements: { role: ROLE_SUPER_ADMIN }, transaction },
    );

    const [roleRows] = await sequelize.query(
      'SELECT id FROM roles WHERE name = :role LIMIT 1',
      { replacements: { role: ROLE_SUPER_ADMIN }, transaction },
    );
    const role = roleRows[0];

    if (!role) {
      throw new Error(`No se pudo resolver el rol ${ROLE_SUPER_ADMIN}`);
    }

    const [existingUsers] = await sequelize.query(
      'SELECT id FROM users WHERE email = :email LIMIT 1',
      { replacements: { email }, transaction },
    );

    if (existingUsers.length > 0) {
      throw new Error(`Ya existe un usuario con el email ${email}`);
    }

    const [insertedUsers] = await sequelize.query(
      `INSERT INTO users (store_id, full_name, email, password_hash, active, created_at, updated_at)
       VALUES (NULL, :fullName, :email, :passwordHash, true, NOW(), NOW())
       RETURNING id`,
      {
        replacements: { fullName: DEFAULT_FULL_NAME, email, passwordHash },
        transaction,
      },
    );
    const userId = Number(insertedUsers[0].id);

    await sequelize.query(
      `INSERT INTO user_roles (user_id, role_id, created_at, updated_at)
       VALUES (:userId, :roleId, NOW(), NOW())`,
      { replacements: { userId, roleId: role.id }, transaction },
    );

    return { id: userId, email, role: ROLE_SUPER_ADMIN };
  });
}

/**
 * Runs the interactive super-admin creation flow.
 *
 * @param {{ input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream }} [streams] - Optional streams.
 * @returns {Promise<{ id: number, email: string, role: string }>} Created user summary.
 */
async function main(streams = {}) {
  const email = await promptEmail(streams);
  const password = await promptPassword(streams);
  const sequelize = createSequelize();

  try {
    const created = await createSuperAdmin(sequelize, { email, password });
    const output = streams.output || process.stdout;
    output.write(`Super administrador creado: ${created.email} (id ${created.id})\n`);
    return created;
  } finally {
    await sequelize.close();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}

module.exports = {
  createSequelize,
  createSuperAdmin,
  normalizeEmail,
  promptEmail,
  promptHidden,
  promptPassword,
  validatePassword,
};
