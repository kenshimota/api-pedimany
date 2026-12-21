import assert from 'node:assert/strict';
import test from 'node:test';
import { Sequelize } from 'sequelize';
import { defineModels } from '../src/models';

test('service category and service models map tables, columns and associations', () => {
  const sequelize = new Sequelize({ dialect: 'postgres' });
  const models = defineModels(sequelize);
  const categoryAttributes = models.ServiceCategory.getAttributes();

  assert.equal(models.ServiceCategory.getTableName(), 'service_categories');
  assert.equal(categoryAttributes.name?.allowNull, false);
  assert.equal(categoryAttributes.name?.unique, true);
  assert.equal(categoryAttributes.active?.allowNull, false);
  assert.equal(categoryAttributes.active?.defaultValue, true);

  const serviceAttributes = models.Service.getAttributes();
  assert.equal(models.Service.getTableName(), 'services');
  assert.equal(serviceAttributes.storeId?.field, 'store_id');
  assert.equal(serviceAttributes.storeId?.allowNull, false);
  assert.equal(serviceAttributes.categoryId?.field, 'category_id');
  assert.equal(serviceAttributes.categoryId?.allowNull, false);
  assert.equal(serviceAttributes.name?.allowNull, false);
  assert.equal(serviceAttributes.description?.allowNull, true);
  assert.equal(serviceAttributes.priceCents?.field, 'price_cents');
  assert.equal(serviceAttributes.priceCents?.allowNull, false);
  assert.equal(serviceAttributes.durationMinutes?.field, 'duration_minutes');
  assert.equal(serviceAttributes.durationMinutes?.allowNull, false);
  assert.equal(serviceAttributes.active?.allowNull, false);
  assert.equal(serviceAttributes.active?.defaultValue, true);

  const rawAttributes = serviceAttributes as unknown as Record<
    string,
    { field?: string } | undefined
  >;
  assert.equal(rawAttributes.createdAt?.field, 'created_at');
  assert.equal(rawAttributes.updatedAt?.field, 'updated_at');

  const builtService = models.Service.build({
    storeId: 1,
    categoryId: 1,
    name: 'Manicura tradicional',
    priceCents: 15000,
    durationMinutes: 45,
  });
  assert.equal(builtService.active, true);
  assert.equal(builtService.description, undefined);

  assert.ok(models.ServiceCategory.associations.services);
  assert.ok(models.Service.associations.category);
});
