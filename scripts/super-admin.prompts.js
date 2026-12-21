'use strict';

const readline = require('node:readline/promises');

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_EMAIL_LENGTH = 150;
const EMAIL_PATTERN =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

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

module.exports = {
  normalizeEmail,
  promptEmail,
  promptHidden,
  promptLine,
  promptPassword,
  validatePassword,
};
