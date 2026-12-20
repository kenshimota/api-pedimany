import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';
import { parseEnv, type Env } from '../src/config/env';

/**
 * Builds a valid environment configuration for HTTP tests.
 *
 * @returns Test environment configuration.
 */
function createTestEnv(): Env {
  return parseEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:password@localhost:5432/api_test',
    CORS_ORIGINS: 'http://localhost:3000',
  });
}

/**
 * Builds a health check callback that resolves or rejects based on the flag.
 *
 * @param connected - Whether the fake database should be reachable.
 * @returns Database health check callback.
 */
function createCheck(connected: boolean): () => Promise<void> {
  return async () => {
    if (!connected) {
      throw new Error('connection refused');
    }
  };
}

/**
 * Builds the application under test with a controllable database check.
 *
 * @param connected - Whether the fake database should be reachable.
 * @returns Configured Express application.
 */
function createTestApp(connected = true) {
  return createApp({ env: createTestEnv(), checkDatabase: createCheck(connected) });
}

test('GET /api/v1/health returns 200 when PostgreSQL is connected', async () => {
  const app = createTestApp();
  const response = await request(app).get('/api/v1/health');

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: 'ok', database: 'connected' });
  assert.equal(response.headers['x-powered-by'], undefined);
  assert.equal(response.headers['x-content-type-options'], 'nosniff');
});

test('GET /api/v1/health returns 503 without leaking connection details when down', async () => {
  const app = createTestApp(false);
  const response = await request(app).get('/api/v1/health');

  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { status: 'degraded', database: 'disconnected' });
  assert.equal(JSON.stringify(response.body).includes('connection refused'), false);
});

test('unknown routes return a safe 404 payload', async () => {
  const app = createTestApp();
  const response = await request(app).get('/api/v1/missing');

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    error: { code: 'NOT_FOUND', message: 'Resource not found' },
  });
});

test('invalid JSON returns 400 and oversized payloads return 413', async () => {
  const app = createTestApp();

  const invalidJson = await request(app)
    .post('/api/v1/health')
    .set('Content-Type', 'application/json')
    .send('{"broken":');

  assert.equal(invalidJson.status, 400);
  assert.equal(invalidJson.body.error.code, 'INVALID_JSON');

  const oversized = await request(app)
    .post('/api/v1/health')
    .set('Content-Type', 'application/json')
    .send(JSON.stringify({ data: 'x'.repeat(150000) }));

  assert.equal(oversized.status, 413);
  assert.equal(oversized.body.error.code, 'PAYLOAD_TOO_LARGE');
});

test('CORS only reflects allowlisted origins', async () => {
  const app = createTestApp();

  const allowed = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:3000');

  assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:3000');

  const denied = await request(app).get('/api/v1/health').set('Origin', 'http://evil.example.com');

  assert.equal(denied.headers['access-control-allow-origin'], undefined);
});
