import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';
import { parseEnv, type Env } from '../src/config/env';

const EXPECTED_PATHS = [
  '/api/v1/health',
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/logout',
  '/api/v1/auth/me',
  '/api/v1/auth/clients',
  '/api/v1/users',
  '/api/v1/users/{id}',
  '/api/v1/clients',
  '/api/v1/clients/{id}',
  '/api/v1/service-categories',
  '/api/v1/service-categories/{id}',
  '/api/v1/services',
  '/api/v1/services/{id}',
  '/api/v1/appointment-statuses',
  '/api/v1/appointments/statuses',
  '/api/v1/appointments',
  '/api/v1/appointments/{id}',
  '/api/v1/appointments/{id}/approve',
  '/api/v1/appointments/{id}/reject',
  '/api/v1/appointments/{id}/status',
  '/api/v1/rendered-services',
  '/api/v1/rendered-services/{id}',
  '/api/v1/rendered-services/{id}/payments',
  '/api/v1/payment-statuses',
  '/api/v1/payment-methods',
  '/api/v1/stores',
  '/api/v1/stores/{id}',
  '/api/v1/stores/{id}/manicurists',
  '/api/v1/stores/{id}/services',
  '/api/v1/super-admin/stores',
  '/api/v1/super-admin/stores/{id}',
  '/api/v1/super-admin/stores/{id}/verification',
];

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
 * Builds the application under test without business route dependencies.
 *
 * @returns Configured Express application.
 */
function createTestApp() {
  return createApp({
    env: createTestEnv(),
    checkDatabase: async () => undefined,
  });
}

test('GET /api/docs.json serves a complete OpenAPI document', async () => {
  const response = await request(createTestApp()).get('/api/docs.json');

  assert.equal(response.status, 200);
  assert.equal(response.body.openapi, '3.0.3');
  assert.equal(response.body.info.title, 'Pedimany API');
  assert.deepEqual(response.body.components.securitySchemes.bearerAuth.type, 'http');

  const paths = response.body.paths as Record<string, Record<string, unknown>>;
  assert.deepEqual(Object.keys(paths).sort(), [...EXPECTED_PATHS].sort());

  const operationIds = new Set<string>();
  for (const [path, methods] of Object.entries(paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      const op = operation as {
        tags?: string[];
        operationId?: string;
        responses?: Record<string, unknown>;
      };
      assert.ok(op.tags?.length, `${method.toUpperCase()} ${path} must define tags`);
      const operationId = op.operationId;
      assert.ok(operationId, `${method.toUpperCase()} ${path} must define operationId`);
      assert.ok(op.responses && Object.keys(op.responses).length > 0);
      assert.equal(operationIds.has(operationId), false, `Duplicate ${operationId}`);
      operationIds.add(operationId);
    }
  }
});

test('GET /api/docs serves the Swagger UI page', async () => {
  const response = await request(createTestApp()).get('/api/docs/');

  assert.equal(response.status, 200);
  assert.match(response.headers['content-type'] ?? '', /text\/html/);
  assert.match(response.text, /swagger-ui/i);
});
