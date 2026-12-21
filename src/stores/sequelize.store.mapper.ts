import type { Includeable, ModelStatic, Transaction } from 'sequelize';
import type { Store } from '../models/store.model';
import type { StoreVerificationStatus } from '../models/store-verification-status.model';
import {
  STORE_VERIFICATION_UNVERIFIED,
  STORE_VERIFICATION_VERIFIED,
  type StoreRecord,
  type StoreVerificationStatusName,
} from './store.types';

export interface StoreModelSet {
  Store: ModelStatic<Store>;
  StoreVerificationStatus: ModelStatic<StoreVerificationStatus>;
}

export interface StoreWithVerificationStatus extends Store {
  verificationStatus?: StoreVerificationStatus;
}

/**
 * Validates and narrows a stored verification status name.
 *
 * @param name - Status name read from the catalog table.
 * @returns Known verification status name.
 */
export function expectVerificationStatusName(name: string): StoreVerificationStatusName {
  if (name === STORE_VERIFICATION_VERIFIED || name === STORE_VERIFICATION_UNVERIFIED) {
    return name;
  }

  throw new Error(`Unknown store verification status: ${name}`);
}

/**
 * Builds the include clause that loads the store verification status catalog row.
 *
 * @param models - Store model set.
 * @returns Sequelize include option.
 */
export function buildStoreVerificationInclude(models: StoreModelSet): Includeable {
  return { model: models.StoreVerificationStatus, as: 'verificationStatus' };
}

/**
 * Resolves a verification status catalog row by name or throws when missing.
 *
 * @param models - Store model set.
 * @param name - Verification status name.
 * @param transaction - Optional active transaction.
 * @returns Verification status catalog instance.
 */
export async function requireVerificationStatus(
  models: StoreModelSet,
  name: StoreVerificationStatusName,
  transaction?: Transaction,
): Promise<StoreVerificationStatus> {
  const status = await models.StoreVerificationStatus.findOne({
    where: { name },
    transaction,
  });

  if (!status) {
    throw new Error(`Store verification status is not seeded: ${name}`);
  }

  return status;
}

/**
 * Converts a Sequelize store instance with loaded status into a plain record.
 *
 * @param instance - Persisted store instance with verificationStatus loaded.
 * @returns Plain store record.
 */
export function toStoreRecord(instance: StoreWithVerificationStatus): StoreRecord {
  if (!instance.verificationStatus) {
    throw new Error('Store verification status association was not loaded');
  }

  return {
    id: instance.id,
    name: instance.name,
    address: instance.address,
    phone: instance.phone,
    active: instance.active,
    verificationStatus: expectVerificationStatusName(instance.verificationStatus.name),
    verifiedAt: instance.verifiedAt,
    verifiedByUserId: instance.verifiedByUserId,
    verificationNotes: instance.verificationNotes,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Reloads a store by primary key including its verification status.
 *
 * @param models - Store model set.
 * @param id - Store identifier.
 * @param transaction - Optional active transaction.
 * @returns Plain store record or null when absent.
 */
export async function loadStoreRecordById(
  models: StoreModelSet,
  id: number,
  transaction?: Transaction,
): Promise<StoreRecord | null> {
  const store = await models.Store.findByPk(id, {
    include: [buildStoreVerificationInclude(models)],
    transaction,
  });

  return store ? toStoreRecord(store as StoreWithVerificationStatus) : null;
}

/**
 * Reloads a store by primary key or throws when it is unexpectedly absent.
 *
 * @param models - Store model set.
 * @param id - Store identifier.
 * @param transaction - Optional active transaction.
 * @returns Persisted store record.
 */
export async function requireStoreRecordById(
  models: StoreModelSet,
  id: number,
  transaction?: Transaction,
): Promise<StoreRecord> {
  const record = await loadStoreRecordById(models, id, transaction);

  if (!record) {
    throw new Error('Store record could not be reloaded');
  }

  return record;
}
