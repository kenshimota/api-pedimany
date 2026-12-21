'use strict';

const bcrypt = require('bcryptjs');
const readline = require('node:readline/promises');
const { Sequelize } = require('sequelize');

const BCRYPT_ROUNDS = 10;
const ROLE_SUPER_ADMIN = 'super_admin';
const DEFAULT_FULL_NAME = 'Super Administrador';
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_EMAIL_LENGTH = 150;
const EMAIL_PATTERN =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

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
 * Normalizes and validates the super-admin email address.
 *
 * @param {unknown} value - Raw email input.
 * @returns {string} Lowercase normalized email.
 */
function normalizeEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';

  if (!email) {
    throw new Error('El email es obligatorio');
  }

  if (email.length > MAX_EMAIL_LENGTH) {
    throw new Error(`El email debe tener como máximo ${MAX_EMAIL_LENGTH} caracteres`);
  }

  if (!EMAIL_PATTERN.test(email)) {
    throw new Error('El email no es válido');
  }

  return email;
}

/**
 * Validates the super-admin plain-text password before hashing it.
 *
 * @param {unknown} value - Raw password input.
 * @returns {string} Validated password.
 */
function validatePassword(value) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error('La contraseña es obligatoria');
  }

  if (value.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`);
  }

  if (value.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`La contraseña debe tener como máximo ${MAX_PASSWORD_LENGTH} caracteres`);
  }

  return value;
}

/**
 * Prompts for a visible line of text.
 *
 * @param {string} promptText - Prompt shown to the user.
 * @param {{ input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream }} [streams] - Optional streams.
 * @returns {Promise<string>} Answer without trailing line break.
 */
async function promptLine(promptText, streams = {}) {
  const input = streams.input || process.stdin;
  const output = streams.output || process.stdout;
  const rl = readline.createInterface({ input, output });

  try {
    return await rl.question(promptText);
  } finally {
    rl.close();
  }
}

/**
 * Prompts for a password without echoing it to the terminal.
 *
 * Uses raw terminal mode when available and falls back to a plain line read
 * when stdin is not a TTY (for example piped input).
 *
 * @param {string} promptText - Prompt shown to the user.
 * @param {{ input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream }} [streams] - Optional streams.
 * @returns {Promise<string>} Entered password.
 */
function promptHidden(promptText, streams = {}) {
  const input = streams.input || process.stdin;
  const output = streams.output || process.stdout;

  if (!input.isTTY) {
    return promptLine(promptText, { input, output });
  }

  return new Promise((resolve, reject) => {
    let value = '';
    let settled = false;

    /**
     * Restores the terminal state and resolves or rejects the prompt.
     *
     * @param {Error} [error] - Error that cancels the prompt.
     * @returns {void}
     */
    const finish = (error) => {
      if (settled) {
        return;
      }
      settled = true;
      input.removeListener('data', onData);
      input.setRawMode(false);
      input.pause();
      output.write('\n');

      if (error) {
        reject(error);
        return;
      }
      resolve(value);
    };

    /**
     * Handles raw keypress chunks for editing and submitting the password.
     *
     * @param {string} chunk - Raw character data.
     * @returns {void}
     */
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === '\u0003') {
          finish(new Error('Cancelado'));
          return;
        }
        if (char === '\r' || char === '\n') {
          finish();
          return;
        }
        if (char === '\u007f' || char === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
            output.write('\b \b');
          }
          continue;
        }
        if (char >= ' ') {
          value += char;
          output.write('*');
        }
      }
    };

    output.write(promptText);
    input.setRawMode(true);
    input.resume();
    input.setEncoding('utf8');
    input.on('data', onData);
  });
}

/**
 * Prompts until a valid email is entered.
 *
 * @param {{ input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream }} [streams] - Optional streams.
 * @returns {Promise<string>} Validated email.
 */
async function promptEmail(streams = {}) {
  const output = streams.output || process.stdout;

  for (;;) {
    const answer = await promptLine('Email del super administrador: ', streams);
    try {
      return normalizeEmail(answer);
    } catch (error) {
      output.write(`${error.message}\n`);
    }
  }
}

/**
 * Prompts until a valid hidden password is entered.
 *
 * @param {{ input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream }} [streams] - Optional streams.
 * @returns {Promise<string>} Validated password.
 */
async function promptPassword(streams = {}) {
  const output = streams.output || process.stdout;

  for (;;) {
    const answer = await promptHidden('Contraseña del super administrador: ', streams);
    try {
      return validatePassword(answer);
    } catch (error) {
      output.write(`${error.message}\n`);
    }
  }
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
  promptLine,
  promptPassword,
  validatePassword,
};
