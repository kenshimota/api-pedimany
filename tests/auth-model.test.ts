import assert from 'node:assert/strict';
import test from 'node:test';
import { Sequelize } from 'sequelize';
import { defineModels } from '../src/models';

test('auth models map tables, columns and associations without role_id or client_id', () => {
  const sequelize = new Sequelize({ dialect: 'postgres' });
  const models = defineModels(sequelize);

  assert.equal(models.Role.getTableName(), 'roles');
  assert.equal(models.User.getTableName(), 'users');
  assert.equal(models.UserRole.getTableName(), 'user_roles');
  assert.equal(models.UserSession.getTableName(), 'user_sessions');
  assert.equal(models.UserClient.getTableName(), 'user_clients');

  const userAttributes = models.User.getAttributes();
  assert.equal(userAttributes.storeId?.field, 'store_id');
  assert.equal(userAttributes.storeId?.allowNull, true);
  assert.equal(userAttributes.fullName?.field, 'full_name');
  assert.equal(userAttributes.passwordHash?.field, 'password_hash');
  assert.equal(userAttributes.active?.defaultValue, true);
  assert.equal('roleId' in userAttributes, false);
  assert.equal('clientId' in userAttributes, false);

  const sessionAttributes = models.UserSession.getAttributes();
  assert.equal(sessionAttributes.userId?.field, 'user_id');
  assert.equal(sessionAttributes.tokenHash?.field, 'token_hash');
  assert.equal(sessionAttributes.expiresAt?.field, 'expires_at');
  assert.equal(sessionAttributes.revokedAt?.field, 'revoked_at');
  assert.equal(sessionAttributes.revokedAt?.allowNull, true);

  assert.ok(models.User.associations.userRoles);
  assert.ok(models.User.associations.sessions);
  assert.ok(models.User.associations.clientLinks);
  assert.ok(models.UserRole.associations.role);
  assert.ok(models.UserRole.associations.user);
  assert.ok(models.UserClient.associations.user);
  assert.ok(models.UserClient.associations.client);
});
