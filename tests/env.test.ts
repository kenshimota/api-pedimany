import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEnv } from '../src/config/env';

/**
 * Builds a valid environment source for tests.
 *
 * @param overrides - Values that replace or remove defaults.
 * @returns Environment map for parser tests.
 */
function baseSource(overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:password@localhost:5432/api_test',
    CORS_ORIGINS: 'http://localhost:3000',
    ...overrides,
  };
}

test('parseEnv accepts DATABASE_URL and applies defaults', () => {
  const env = parseEnv(baseSource());

  assert.equal(env.nodeEnv, 'test');
  assert.equal(env.port, 3000);
  assert.deepEqual(env.corsOrigins, ['http://localhost:3000']);
  assert.ok('url' in env.database);
  assert.equal(env.database.ssl, false);
});

test('parseEnv accepts discrete PostgreSQL credentials', () => {
  const env = parseEnv(
    baseSource({
      DATABASE_URL: undefined,
      DB_HOST: 'localhost',
      DB_PORT: '5433',
      DB_NAME: 'manicure',
      DB_USER: 'manicure_user',
      DB_PASSWORD: 'placeholder',
      DB_SSL: 'true',
    }),
  );

  assert.ok('host' in env.database);
  assert.equal(env.database.port, 5433);
  assert.equal(env.database.name, 'manicure');
  assert.equal(env.database.ssl, true);
});

test('parseEnv rejects missing database configuration', () => {
  assert.throws(() => parseEnv(baseSource({ DATABASE_URL: undefined })), /DB_HOST is required/);
});

test('parseEnv rejects invalid port and non-postgres URLs', () => {
  assert.throws(() => parseEnv(baseSource({ PORT: '70000' })), /PORT must be between/);
  assert.throws(
    () => parseEnv(baseSource({ DATABASE_URL: 'mysql://user:pass@localhost:3306/db' })),
    /postgres or postgresql protocol/,
  );
  assert.throws(
    () => parseEnv(baseSource({ DATABASE_URL: 'not-a-url' })),
    /DATABASE_URL must be a valid URL/,
  );
});

test('parseEnv normalizes and deduplicates CORS origins', () => {
  const env = parseEnv(
    baseSource({
      CORS_ORIGINS: 'http://localhost:3000/, https://app.example.com, http://localhost:3000',
    }),
  );

  assert.deepEqual(env.corsOrigins, ['http://localhost:3000', 'https://app.example.com']);
});

test('parseEnv rejects invalid CORS origins', () => {
  assert.throws(() => parseEnv(baseSource({ CORS_ORIGINS: 'ftp://example.com' })), /http or https/);
});
