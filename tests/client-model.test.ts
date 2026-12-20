import assert from 'node:assert/strict';
import test from 'node:test';
import { Sequelize } from 'sequelize';
import { defineModels } from '../src/models';

test('client and user link models map table and column names', () => {
  const sequelize = new Sequelize({ dialect: 'postgres' });
  const models = defineModels(sequelize);
  const attributes = models.Client.getAttributes();

  assert.equal(models.Client.getTableName(), 'clients');
  assert.equal(attributes.storeId?.field, 'store_id');
  assert.equal(attributes.fullName?.field, 'full_name');
  assert.equal(attributes.fullName?.allowNull, false);
  assert.equal(attributes.phone?.allowNull, false);
  assert.equal(attributes.email?.allowNull, true);
  assert.equal(attributes.active?.allowNull, false);
  assert.equal(attributes.active?.defaultValue, true);

  const rawAttributes = models.Client.getAttributes() as unknown as Record<
    string,
    { field?: string } | undefined
  >;
  assert.equal(rawAttributes.createdAt?.field, 'created_at');
  assert.equal(rawAttributes.updatedAt?.field, 'updated_at');

  const client = models.Client.build({
    storeId: 1,
    fullName: 'Ana Pérez',
    phone: '5512345678',
  });
  assert.equal(client.active, true);

  assert.equal(models.UserClient.getTableName(), 'user_clients');
  assert.equal(models.UserClient.getAttributes().userId.field, 'user_id');
  assert.equal(models.UserClient.getAttributes().clientId.field, 'client_id');
  assert.ok(models.Client.associations.userLinks);
});
