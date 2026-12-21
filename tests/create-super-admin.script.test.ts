import assert from 'node:assert/strict';
import test from 'node:test';
import bcrypt from 'bcryptjs';

interface CreatedSuperAdmin {
  id: number;
  email: string;
  role: string;
}

interface RecordedQuery {
  sql: string;
  options?: {
    replacements?: Record<string, unknown>;
    transaction?: unknown;
  };
}

interface FakeSequelize {
  queries: RecordedQuery[];
  transaction: <T>(callback: (transaction: { id: string }) => Promise<T>) => Promise<T>;
  query: (sql: string, options?: RecordedQuery['options']) => Promise<unknown[]>;
}

interface CreateSuperAdminScript {
  normalizeEmail: (value: unknown) => string;
  validatePassword: (value: unknown) => string;
  createSuperAdmin: (
    sequelize: FakeSequelize,
    credentials: { email: string; password: string },
  ) => Promise<CreatedSuperAdmin>;
}

const script: CreateSuperAdminScript = require('../scripts/create-super-admin.js');

/**
 * Builds a fake Sequelize connection that records queries for assertions.
 *
 * @param existingUser - Whether the email already exists in users.
 * @returns Fake connection with recorded queries.
 */
function buildFakeSequelize(existingUser = false): FakeSequelize {
  const queries: RecordedQuery[] = [];
  const transaction = { id: 'tx-1' };

  return {
    queries,
    async transaction<T>(callback: (transaction: { id: string }) => Promise<T>): Promise<T> {
      return callback(transaction);
    },
    async query(sql: string, options?: RecordedQuery['options']): Promise<unknown[]> {
      queries.push({ sql, options });

      if (sql.includes('SELECT id FROM roles')) {
        return [[{ id: 4 }], []];
      }
      if (sql.includes('SELECT id FROM users')) {
        return [existingUser ? [{ id: 1 }] : [], []];
      }
      if (sql.includes('INSERT INTO users')) {
        return [[{ id: 9 }], []];
      }
      return [[], []];
    },
  };
}

test('super-admin script validates and normalizes email and password', () => {
  assert.equal(script.normalizeEmail(' Super.Admin@Example.COM '), 'super.admin@example.com');
  assert.throws(() => script.normalizeEmail(''), /obligatorio/);
  assert.throws(() => script.normalizeEmail('not-an-email'), /no es válido/);
  assert.throws(() => script.normalizeEmail(`${'a'.repeat(145)}@ex.com`), /máximo 150/);

  assert.equal(script.validatePassword('Secret123'), 'Secret123');
  assert.throws(() => script.validatePassword(''), /obligatoria/);
  assert.throws(() => script.validatePassword('short'), /al menos 8/);
  assert.throws(() => script.validatePassword('a'.repeat(129)), /máximo 128/);
});

test('super-admin script creates an active user with bcrypt password and role link', async () => {
  const fake = buildFakeSequelize();
  const created = await script.createSuperAdmin(fake, {
    email: 'Super.Admin@Example.COM',
    password: 'Secret123',
  });

  assert.deepEqual(created, { id: 9, email: 'super.admin@example.com', role: 'super_admin' });

  const insertUser = fake.queries.find((query) => query.sql.includes('INSERT INTO users'));
  assert.ok(insertUser);
  assert.equal(insertUser.options?.transaction, fake.queries[0]?.options?.transaction);
  assert.equal(insertUser.options?.replacements?.email, 'super.admin@example.com');
  assert.notEqual(insertUser.options?.replacements?.passwordHash, 'Secret123');
  assert.equal(
    await bcrypt.compare('Secret123', String(insertUser.options?.replacements?.passwordHash)),
    true,
  );

  const insertRoleLink = fake.queries.find((query) => query.sql.includes('INSERT INTO user_roles'));
  assert.ok(insertRoleLink);
  assert.deepEqual(insertRoleLink.options?.replacements, { userId: 9, roleId: 4 });
});

test('super-admin script rejects an existing user email without inserting', async () => {
  const fake = buildFakeSequelize(true);

  await assert.rejects(
    script.createSuperAdmin(fake, { email: 'existing@example.com', password: 'Secret123' }),
    /Ya existe un usuario con el email existing@example.com/,
  );

  assert.equal(
    fake.queries.some((query) => query.sql.includes('INSERT INTO users')),
    false,
  );
  assert.equal(
    fake.queries.some((query) => query.sql.includes('INSERT INTO user_roles')),
    false,
  );
});
