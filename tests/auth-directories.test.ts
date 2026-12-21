import assert from 'node:assert/strict';
import test from 'node:test';
import { Op } from 'sequelize';
import { SequelizeManicuristDirectory } from '../src/appointments/sequelize.manicurist.directory';
import type { ModelStatic } from 'sequelize';
import type { Role } from '../src/models/role.model';
import type { UserRole } from '../src/models/user-role.model';
import type { User } from '../src/models/user.model';
import { SequelizeStoreManicuristDirectory } from '../src/stores/sequelize.store-manicurist.directory';

const roleRows = [{ id: 1, name: 'manicurist' }];
const userRows = [
  { id: 10, storeId: 1, fullName: 'Ana', active: true },
  { id: 11, storeId: 1, fullName: 'Bea', active: false },
  { id: 12, storeId: 2, fullName: 'Carla', active: true },
];
const linkRows = [
  { id: 1, userId: 10, roleId: 1 },
  { id: 2, userId: 11, roleId: 1 },
  { id: 3, userId: 12, roleId: 1 },
];

/**
 * Builds minimal Sequelize-like models backed by the fixture arrays.
 *
 * @returns Stub models for directory tests.
 */
function createDirectoryModels() {
  const Role = {
    findOne: async ({ where }: { where: { name: string } }) =>
      roleRows.find((role) => role.name === where.name) ?? null,
  };
  const UserRole = {
    findOne: async ({ where }: { where: { userId: number; roleId: number } }) =>
      linkRows.find((link) => link.userId === where.userId && link.roleId === where.roleId) ?? null,
    findAll: async ({ where }: { where: { roleId: number } }) =>
      linkRows.filter((link) => link.roleId === where.roleId),
  };
  const User = {
    findOne: async ({ where }: { where: { id: number; storeId: number; active: boolean } }) =>
      userRows.find(
        (user) =>
          user.id === where.id && user.storeId === where.storeId && user.active === where.active,
      ) ?? null,
    findAll: async ({
      where,
    }: {
      where: { id: Record<symbol, number[]>; storeId: number; active: boolean };
    }) => {
      const ids = where.id[Op.in] ?? [];
      return userRows
        .filter(
          (user) =>
            ids.includes(user.id) && user.storeId === where.storeId && user.active === where.active,
        )
        .sort((left, right) => left.fullName.localeCompare(right.fullName) || left.id - right.id);
    },
  };

  return {
    User: User as unknown as ModelStatic<User>,
    Role: Role as unknown as ModelStatic<Role>,
    UserRole: UserRole as unknown as ModelStatic<UserRole>,
  };
}

test('real manicurist directory validates active manicurist role and store', async () => {
  const directory = new SequelizeManicuristDirectory(createDirectoryModels());

  assert.equal(await directory.isManicuristInStore(10, 1), true);
  assert.equal(await directory.isManicuristInStore(10, 2), false);
  assert.equal(await directory.isManicuristInStore(11, 1), false);
  assert.equal(await directory.isManicuristInStore(12, 2), true);
  assert.equal(await directory.isManicuristInStore(99, 1), false);
});

test('real store manicurist directory lists only active manicurists of the store', async () => {
  const directory = new SequelizeStoreManicuristDirectory(createDirectoryModels());

  assert.deepEqual(await directory.listActiveByStore(1), [{ id: 10, fullName: 'Ana' }]);
  assert.deepEqual(await directory.listActiveByStore(2), [{ id: 12, fullName: 'Carla' }]);
  assert.deepEqual(await directory.listActiveByStore(3), []);
});
