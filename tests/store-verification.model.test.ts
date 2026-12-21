import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Sequelize } from 'sequelize';
import { defineModels } from '../src/models';

interface MigrationModule {
  up: (queryInterface: unknown, sequelize: unknown) => Promise<void>;
  down: (queryInterface: unknown, sequelize: unknown) => Promise<void>;
}

interface SeederModule {
  up: (queryInterface: unknown, sequelize?: unknown) => Promise<void>;
  down: (queryInterface: unknown, sequelize: unknown) => Promise<void>;
}

interface QueryCall {
  method: string;
  args: unknown[];
}

/**
 * Builds a minimal Sequelize constructor stub for migration unit tests.
 *
 * @returns Stub exposing the types and literal helper used by migrations.
 */
function buildSequelizeStub(): Record<string, unknown> {
  return {
    INTEGER: 'INTEGER',
    DATE: 'DATE',
    TEXT: 'TEXT',
    BOOLEAN: 'BOOLEAN',
    STRING: (length: number) => `STRING(${length})`,
    literal: (value: string) => ({ literal: value }),
  };
}

/**
 * Builds a recording query interface fake for migration tests.
 *
 * @param statusId - Identifier returned by the unverified status lookup.
 * @returns Query interface fake and recorded calls/queries.
 */
function buildQueryInterfaceFake(statusId = 7): {
  queryInterface: Record<string, unknown>;
  calls: QueryCall[];
  queries: Array<{ sql: string; replacements?: unknown }>;
} {
  const calls: QueryCall[] = [];
  const queries: Array<{ sql: string; replacements?: unknown }> = [];
  const record =
    (method: string) =>
    async (...args: unknown[]) => {
      calls.push({ method, args });
    };
  const queryInterface = {
    createTable: record('createTable'),
    addConstraint: record('addConstraint'),
    addColumn: record('addColumn'),
    removeColumn: record('removeColumn'),
    addIndex: record('addIndex'),
    removeIndex: record('removeIndex'),
    bulkInsert: record('bulkInsert'),
    bulkDelete: record('bulkDelete'),
    dropTable: record('dropTable'),
    sequelize: {
      query: async (sql: string, options?: { replacements?: unknown }) => {
        queries.push({ sql, replacements: options?.replacements });
        return sql.trimStart().startsWith('SELECT') ? [[{ id: statusId }], []] : [[], []];
      },
    },
  };

  return { queryInterface, calls, queries };
}

test('store verification models map tables, columns, defaults and associations', () => {
  const sequelize = new Sequelize({ dialect: 'postgres' });
  const models = defineModels(sequelize);
  const storeAttributes = models.Store.getAttributes();

  assert.equal(models.StoreVerificationStatus.getTableName(), 'store_verification_statuses');
  assert.equal(models.StoreVerificationEvent.getTableName(), 'store_verification_events');

  const statusAttributes = models.StoreVerificationStatus.getAttributes();
  assert.equal(statusAttributes.name?.allowNull, false);
  assert.equal(statusAttributes.name?.unique, true);

  assert.equal(storeAttributes.verificationStatusId?.field, 'verification_status_id');
  assert.equal(storeAttributes.verificationStatusId?.allowNull, false);
  assert.equal(storeAttributes.verifiedAt?.field, 'verified_at');
  assert.equal(storeAttributes.verifiedAt?.allowNull, true);
  assert.equal(storeAttributes.verifiedByUserId?.field, 'verified_by_user_id');
  assert.equal(storeAttributes.verifiedByUserId?.allowNull, true);
  assert.equal(storeAttributes.verificationNotes?.field, 'verification_notes');
  assert.equal(storeAttributes.verificationNotes?.allowNull, true);

  const eventAttributes = models.StoreVerificationEvent.getAttributes();
  assert.equal(eventAttributes.storeId?.field, 'store_id');
  assert.equal(eventAttributes.storeId?.allowNull, false);
  assert.equal(eventAttributes.verificationStatusId?.field, 'verification_status_id');
  assert.equal(eventAttributes.verificationStatusId?.allowNull, false);
  assert.equal(eventAttributes.changedByUserId?.field, 'changed_by_user_id');
  assert.equal(eventAttributes.changedByUserId?.allowNull, false);
  assert.equal(eventAttributes.notes?.allowNull, true);
  const rawEventAttributes = eventAttributes as unknown as Record<
    string,
    { field?: string } | undefined
  >;
  assert.equal(rawEventAttributes.createdAt?.field, 'created_at');
  assert.equal('updatedAt' in eventAttributes, false);

  assert.ok(models.Store.associations.verificationStatus);
  assert.ok(models.Store.associations.verifiedBy);
  assert.ok(models.Store.associations.verificationEvents);
  assert.ok(models.StoreVerificationStatus.associations.stores);
  assert.ok(models.StoreVerificationEvent.associations.store);
  assert.ok(models.StoreVerificationEvent.associations.verificationStatus);
  assert.ok(models.StoreVerificationEvent.associations.changedBy);
});

test('store verification migrations create catalog, store columns and events without enums', async () => {
  const SequelizeStub = buildSequelizeStub();
  const createStatuses: MigrationModule = require('../src/database/migrations/20261220000024-create-store-verification-statuses.js');
  const statusesFake = buildQueryInterfaceFake();
  await createStatuses.up(statusesFake.queryInterface, SequelizeStub);

  const createTableCall = statusesFake.calls.find((call) => call.method === 'createTable');
  assert.equal(createTableCall?.args[0], 'store_verification_statuses');
  const statusesColumns = createTableCall?.args[1] as Record<string, unknown>;
  assert.ok(statusesColumns.id);
  assert.ok(statusesColumns.name);
  assert.ok(statusesColumns.created_at);
  assert.ok(statusesColumns.updated_at);
  assert.ok(
    statusesFake.calls.some(
      (call) =>
        call.method === 'addConstraint' &&
        (call.args[0] as string) === 'store_verification_statuses',
    ),
  );

  const addFields: MigrationModule = require('../src/database/migrations/20261220000025-add-store-verification-fields.js');
  const fieldsFake = buildQueryInterfaceFake(7);
  await addFields.up(fieldsFake.queryInterface, SequelizeStub);

  const addedColumns = fieldsFake.calls
    .filter((call) => call.method === 'addColumn')
    .map((call) => call.args[1]);
  assert.deepEqual(addedColumns, [
    'verification_status_id',
    'verified_at',
    'verified_by_user_id',
    'verification_notes',
  ]);
  const statusSeedCall = fieldsFake.calls.find((call) => call.method === 'bulkInsert');
  const seededRows = statusSeedCall?.args[1] as Array<{ name: string }>;
  assert.deepEqual(
    seededRows.map((row) => row.name),
    ['unverified', 'verified'],
  );
  assert.deepEqual(statusSeedCall?.args[2], { ignoreDuplicates: true });
  assert.ok(
    fieldsFake.queries.some(
      (query) =>
        query.sql.includes('UPDATE "stores"') &&
        (query.replacements as { statusId?: number })?.statusId === 7,
    ),
  );
  assert.ok(fieldsFake.queries.some((query) => query.sql.includes('SET DEFAULT 7')));
  assert.ok(fieldsFake.queries.some((query) => query.sql.includes('SET NOT NULL')));
  const indexCall = fieldsFake.calls.find((call) => call.method === 'addIndex');
  assert.equal(indexCall?.args[0], 'stores');
  assert.deepEqual(indexCall?.args[1], ['verification_status_id', 'active']);
  assert.equal(
    (indexCall?.args[2] as { name?: string }).name,
    'stores_verification_status_id_active_idx',
  );

  const createEvents: MigrationModule = require('../src/database/migrations/20261220000026-create-store-verification-events.js');
  const eventsFake = buildQueryInterfaceFake();
  await createEvents.up(eventsFake.queryInterface, SequelizeStub);

  const eventsTableCall = eventsFake.calls.find((call) => call.method === 'createTable');
  assert.equal(eventsTableCall?.args[0], 'store_verification_events');
  const eventColumns = eventsTableCall?.args[1] as Record<string, unknown>;
  assert.deepEqual(Object.keys(eventColumns).sort(), [
    'changed_by_user_id',
    'created_at',
    'id',
    'notes',
    'store_id',
    'verification_status_id',
  ]);
  assert.equal('updated_at' in eventColumns, false);
  const eventsIndex = eventsFake.calls.find((call) => call.method === 'addIndex');
  assert.deepEqual(eventsIndex?.args[1], ['store_id', 'created_at']);
  assert.equal(
    (eventsIndex?.args[2] as { name?: string }).name,
    'store_verification_events_store_id_created_at_idx',
  );
});

test('store verification status seeder is idempotent and reverts seeded names', async () => {
  const seeder: SeederModule = require('../src/database/seeders/20261220000027-seed-store-verification-statuses.js');
  const fake = buildQueryInterfaceFake();
  await seeder.up(fake.queryInterface);
  await seeder.up(fake.queryInterface);

  const inserts = fake.calls.filter((call) => call.method === 'bulkInsert');
  assert.equal(inserts.length, 2);
  assert.equal(inserts[0]?.args[0], 'store_verification_statuses');
  assert.deepEqual(
    (inserts[0]?.args[1] as Array<{ name: string }>).map((row) => row.name),
    ['unverified', 'verified'],
  );
  assert.deepEqual(inserts[0]?.args[2], { ignoreDuplicates: true });

  const operations = { in: (values: string[]) => values };
  await seeder.down(fake.queryInterface, { Op: operations });
  const remove = fake.calls.find((call) => call.method === 'bulkDelete');
  assert.equal(remove?.args[0], 'store_verification_statuses');
});

test('verification repository applies locked transactions and inserts audit events', () => {
  const source = readFileSync('src/stores/sequelize.store-verification.repository.ts', 'utf8');

  assert.match(source, /sequelize\.transaction\(async \(transaction\)/);
  assert.match(source, /lock: transaction\.LOCK\.UPDATE/);
  assert.match(source, /StoreVerificationEvent\.create\(/);
  assert.match(source, /changedByUserId: data\.actorId/);
  assert.match(source, /createdAt: data\.now/);
  assert.match(source, /verifiedAt: verified \? data\.now : null/);
});
