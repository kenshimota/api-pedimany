import { normalizeEmail, normalizePhone } from '../clients/client.normalization';
import {
  assertAllowedKeys,
  assertPlainObject,
  normalizeRequiredName,
  parsePositiveInteger,
  readAliasedField,
  validationError,
} from '../catalog/catalog.validation';
import type { LoginInput, RegisterClientLinkInput, RegisterInput } from './auth.types';

const LOGIN_KEYS = new Set(['email', 'password']);
const REGISTER_KEYS = new Set([
  'fullName',
  'full_name',
  'email',
  'password',
  'clientLinks',
  'client_links',
]);
const LINK_KEYS = new Set(['clientId', 'client_id', 'phone']);
const MAX_PASSWORD_LENGTH = 128;
const MIN_REGISTER_PASSWORD_LENGTH = 8;

/**
 * Normalizes a required email address to lowercase.
 *
 * @param value - Raw email value.
 * @returns Normalized lowercase email.
 */
function normalizeRequiredEmail(value: unknown): string {
  const email = normalizeEmail(value);

  if (email === null) {
    throw validationError('email is required');
  }

  return email;
}

/**
 * Validates a password string for login requests.
 *
 * @param value - Raw password value.
 * @returns Validated password string.
 */
function normalizeLoginPassword(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw validationError('password is required');
  }

  if (value.length > MAX_PASSWORD_LENGTH) {
    throw validationError(`password must be at most ${MAX_PASSWORD_LENGTH} characters`);
  }

  return value;
}

/**
 * Validates a password string for new accounts.
 *
 * @param value - Raw password value.
 * @returns Validated password string.
 */
function normalizeRegistrationPassword(value: unknown): string {
  const password = normalizeLoginPassword(value);

  if (password.length < MIN_REGISTER_PASSWORD_LENGTH) {
    throw validationError(`password must be at least ${MIN_REGISTER_PASSWORD_LENGTH} characters`);
  }

  return password;
}

/**
 * Parses and validates a login request body.
 *
 * @param payload - Raw request body.
 * @returns Normalized login credentials.
 */
export function parseLoginInput(payload: unknown): LoginInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, LOGIN_KEYS);

  return {
    email: normalizeRequiredEmail(source.email),
    password: normalizeLoginPassword(source.password),
  };
}

/**
 * Parses one client link entry of a client registration request.
 *
 * @param raw - Raw link entry.
 * @returns Validated link input.
 */
function parseRegisterLink(raw: unknown): RegisterClientLinkInput {
  const source = assertPlainObject(raw);
  assertAllowedKeys(source, LINK_KEYS);

  const clientField = readAliasedField(source, 'clientId', 'client_id');
  const phoneField = readAliasedField(source, 'phone', 'phone');

  if (!clientField.present) {
    throw validationError('clientId is required');
  }

  return {
    clientId: parsePositiveInteger(clientField.value, 'clientId'),
    phone: normalizePhone(phoneField.value),
  };
}

/**
 * Parses the clientLinks array ensuring it is non-empty and has no duplicates.
 *
 * @param source - Parsed request object.
 * @returns Validated link inputs.
 */
function parseRegisterLinks(source: Record<string, unknown>): RegisterClientLinkInput[] {
  const linksField = readAliasedField(source, 'clientLinks', 'client_links');

  if (!linksField.present || !Array.isArray(linksField.value) || linksField.value.length === 0) {
    throw validationError('clientLinks must be a non-empty array');
  }

  const links = linksField.value.map((entry) => parseRegisterLink(entry));
  const uniqueClients = new Set(links.map((link) => link.clientId));

  if (uniqueClients.size !== links.length) {
    throw validationError('clientLinks must not contain duplicate clientId values');
  }

  return links;
}

/**
 * Parses and validates a client self-registration request body.
 *
 * Only account fields and client links are accepted; roles or storeId in the
 * body are rejected as unknown fields to prevent privilege escalation.
 *
 * @param payload - Raw request body.
 * @returns Validated registration input.
 */
export function parseRegisterInput(payload: unknown): RegisterInput {
  const source = assertPlainObject(payload);
  assertAllowedKeys(source, REGISTER_KEYS);

  const nameField = readAliasedField(source, 'fullName', 'full_name');

  return {
    fullName: normalizeRequiredName(nameField.value, 'fullName', 150),
    email: normalizeRequiredEmail(source.email),
    password: normalizeRegistrationPassword(source.password),
    clientLinks: parseRegisterLinks(source),
  };
}
