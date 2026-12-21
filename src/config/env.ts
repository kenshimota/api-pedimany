import dotenv from 'dotenv';

export type NodeEnvironment = 'development' | 'test' | 'production';

export interface DatabaseUrlConfig {
  url: string;
  ssl: boolean;
}

export interface DatabaseCredentialsConfig {
  host: string;
  port: number;
  name: string;
  user: string;
  password: string;
  ssl: boolean;
}

export type DatabaseConfig = DatabaseUrlConfig | DatabaseCredentialsConfig;

export interface Env {
  nodeEnv: NodeEnvironment;
  port: number;
  database: DatabaseConfig;
  corsOrigins: string[];
  authSessionTtlMinutes: number;
}

const NODE_ENVIRONMENTS: readonly NodeEnvironment[] = ['development', 'test', 'production'];
const DEFAULT_PORT = 3000;
const DEFAULT_DB_PORT = 5432;
const DEFAULT_AUTH_SESSION_TTL_MINUTES = 720;
const MAX_AUTH_SESSION_TTL_MINUTES = 43_200;

/**
 * Reads a required non-empty string from the environment source.
 *
 * @param source - Environment variables map.
 * @param key - Variable name to read.
 * @returns Trimmed variable value.
 */
function readRequiredString(source: NodeJS.ProcessEnv, key: string): string {
  const value = source[key]?.trim();

  if (!value) {
    throw new Error(`${key} is required`);
  }

  return value;
}

/**
 * Parses an integer environment variable within the given bounds.
 *
 * @param raw - Raw environment value.
 * @param key - Variable name used in error messages.
 * @param fallback - Value returned when the variable is unset or empty.
 * @param min - Minimum accepted value.
 * @param max - Maximum accepted value.
 * @returns Parsed integer.
 */
function parseInteger(
  raw: string | undefined,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const value = raw?.trim();

  if (!value) {
    return fallback;
  }

  if (!/^\d+$/.test(value)) {
    throw new Error(`${key} must be an integer between ${min} and ${max}`);
  }

  const parsed = Number(value);

  if (parsed < min || parsed > max) {
    throw new Error(`${key} must be between ${min} and ${max}`);
  }

  return parsed;
}

/**
 * Validates and normalizes the runtime environment name.
 *
 * @param source - Environment variables map.
 * @returns Validated node environment.
 */
function parseNodeEnvironment(source: NodeJS.ProcessEnv): NodeEnvironment {
  const raw = source.NODE_ENV?.trim() || 'development';

  if (!NODE_ENVIRONMENTS.includes(raw as NodeEnvironment)) {
    throw new Error(`NODE_ENV must be one of: ${NODE_ENVIRONMENTS.join(', ')}`);
  }

  return raw as NodeEnvironment;
}

/**
 * Parses a boolean environment variable.
 *
 * @param raw - Raw environment value.
 * @param key - Variable name used in error messages.
 * @param fallback - Value returned when the variable is unset or empty.
 * @returns Parsed boolean.
 */
function parseBoolean(raw: string | undefined, key: string, fallback: boolean): boolean {
  const value = raw?.trim().toLowerCase();

  if (!value) {
    return fallback;
  }

  if (value === 'true' || value === '1') {
    return true;
  }

  if (value === 'false' || value === '0') {
    return false;
  }

  throw new Error(`${key} must be a boolean (true/false)`);
}

/**
 * Parses a URL string, converting parse failures into a descriptive error.
 *
 * @param value - Raw URL string.
 * @param errorMessage - Message used when the value is not a valid URL.
 * @returns Parsed URL object.
 */
function parseUrl(value: string, errorMessage: string): URL {
  try {
    return new URL(value);
  } catch {
    throw new Error(errorMessage);
  }
}

/**
 * Parses the database configuration from either DATABASE_URL or discrete variables.
 *
 * @param source - Environment variables map.
 * @returns Validated database configuration.
 */
function parseDatabaseConfig(source: NodeJS.ProcessEnv): DatabaseConfig {
  const ssl = parseBoolean(source.DB_SSL, 'DB_SSL', false);
  const rawUrl = source.DATABASE_URL?.trim();

  if (rawUrl) {
    const parsedUrl = parseUrl(rawUrl, 'DATABASE_URL must be a valid URL');

    if (parsedUrl.protocol !== 'postgres:' && parsedUrl.protocol !== 'postgresql:') {
      throw new Error('DATABASE_URL must use the postgres or postgresql protocol');
    }

    return { url: rawUrl, ssl };
  }

  return {
    host: readRequiredString(source, 'DB_HOST'),
    port: parseInteger(source.DB_PORT, 'DB_PORT', DEFAULT_DB_PORT, 1, 65535),
    name: readRequiredString(source, 'DB_NAME'),
    user: readRequiredString(source, 'DB_USER'),
    password: source.DB_PASSWORD ?? '',
    ssl,
  };
}

/**
 * Normalizes a single CORS origin into scheme, host and optional port.
 *
 * @param value - Raw origin configured by the operator.
 * @returns Normalized origin string.
 */
function normalizeOrigin(value: string): string {
  const parsed = parseUrl(value, 'CORS_ORIGINS contains an invalid URL');

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('CORS_ORIGINS entries must use http or https');
  }

  return `${parsed.protocol}//${parsed.host}`;
}

/**
 * Parses the comma-separated list of allowed CORS origins.
 *
 * @param source - Environment variables map.
 * @returns Unique normalized origins; empty when cross-origin access is disabled.
 */
function parseCorsOrigins(source: NodeJS.ProcessEnv): string[] {
  const raw = source.CORS_ORIGINS?.trim();

  if (!raw) {
    return [];
  }

  const origins = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .map(normalizeOrigin);

  return [...new Set(origins)];
}

/**
 * Validates all environment variables required by the API.
 *
 * @param source - Environment variables map, defaults to process.env.
 * @returns Validated and normalized environment configuration.
 */
export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  return {
    nodeEnv: parseNodeEnvironment(source),
    port: parseInteger(source.PORT, 'PORT', DEFAULT_PORT, 1, 65535),
    database: parseDatabaseConfig(source),
    corsOrigins: parseCorsOrigins(source),
    authSessionTtlMinutes: parseInteger(
      source.AUTH_SESSION_TTL_MINUTES,
      'AUTH_SESSION_TTL_MINUTES',
      DEFAULT_AUTH_SESSION_TTL_MINUTES,
      1,
      MAX_AUTH_SESSION_TTL_MINUTES,
    ),
  };
}

/**
 * Loads .env (if present) and returns the validated environment configuration.
 *
 * @returns Validated environment configuration.
 */
export function loadEnv(): Env {
  dotenv.config({ quiet: true });
  return parseEnv(process.env);
}
