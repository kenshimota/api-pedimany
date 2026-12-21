import assert from 'node:assert/strict';
import test from 'node:test';
import { Sequelize } from 'sequelize';
import { defineModels } from '../src/models';

test('store model maps table and column names with active default true', () => {
  const sequelize = new Sequelize({ dialect: 'postgres' });
  const models = defineModels(sequelize);
  const attributes = models.Store.getAttributes();

  assert.equal(models.Store.getTableName(), 'stores');
  assert.equal(attributes.name?.allowNull, false);
  assert.equal(attributes.address?.allowNull, true);
  assert.equal(attributes.phone?.allowNull, true);
  assert.equal(attributes.active?.allowNull, false);
  assert.equal(attributes.active?.defaultValue, true);

  const rawAttributes = attributes as unknown as Record<string, { field?: string } | undefined>;
  assert.equal(rawAttributes.createdAt?.field, 'created_at');
  assert.equal(rawAttributes.updatedAt?.field, 'updated_at');

  const store = models.Store.build({ name: 'Sucursal Centro' });
  assert.equal(store.active, true);
  assert.equal(store.address, undefined);
  assert.equal(store.phone, undefined);
});
