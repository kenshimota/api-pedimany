import type { ModelStatic, Sequelize, Transaction } from 'sequelize';
import type { Store } from '../models/store.model';
import type { StoreVerificationEvent } from '../models/store-verification-event.model';
import type { StoreVerificationStatus } from '../models/store-verification-status.model';
import {
  loadStoreRecordById,
  parseVerificationStatusName,
  requireVerificationStatus,
  type StoreModelSet,
} from './sequelize.store.mapper';
import type {
  ApplyStoreVerificationData,
  ApplyStoreVerificationResult,
  StoreVerificationEventRecord,
} from './store.verification.types';
import type { StoreVerificationRepository } from './store.verification.repository';
import { STORE_VERIFICATION_VERIFIED } from './store.types';

export interface SequelizeStoreVerificationModels extends StoreModelSet {
  Store: ModelStatic<Store>;
  StoreVerificationStatus: ModelStatic<StoreVerificationStatus>;
  StoreVerificationEvent: ModelStatic<StoreVerificationEvent>;
}

type EventWithStatus = StoreVerificationEvent & {
  verificationStatus?: StoreVerificationStatus | null;
};

/**
 * Resolves the Sequelize instance bound to the store verification event model.
 *
 * @param models - Store verification models.
 * @returns Bound Sequelize instance.
 */
function requireVerificationSequelize(models: SequelizeStoreVerificationModels): Sequelize {
  const sequelize = models.Store.sequelize;

  if (!sequelize) {
    throw new Error('Store verification models are not bound to a Sequelize instance');
  }

  return sequelize;
}

/**
 * Maps a Sequelize verification event with loaded status into a plain record.
 *
 * @param event - Event instance with verificationStatus loaded.
 * @returns Plain verification event record.
 */
function toEventRecord(event: EventWithStatus): StoreVerificationEventRecord {
  if (!event.verificationStatus) {
    throw new Error('Verification status association was not loaded for event');
  }

  return {
    id: event.id,
    storeId: event.storeId,
    verificationStatus: parseVerificationStatusName(event.verificationStatus.name),
    changedByUserId: event.changedByUserId,
    notes: event.notes,
    createdAt: event.createdAt,
  };
}

/**
 * Applies the verification status update and inserts its audit event inside
 * an existing transaction.
 *
 * @param models - Store verification models.
 * @param store - Locked store instance.
 * @param data - Target verification data.
 * @param transaction - Active transaction.
 * @returns Updated store record and change flag.
 */
async function applyLockedTransition(
  models: SequelizeStoreVerificationModels,
  store: Store,
  data: ApplyStoreVerificationData,
  transaction: Transaction,
): Promise<ApplyStoreVerificationResult> {
  const current = await models.StoreVerificationStatus.findByPk(store.verificationStatusId, {
    transaction,
  });
  const currentName = current ? parseVerificationStatusName(current.name) : null;

  if (currentName === data.verificationStatus) {
    const record = await loadStoreRecordById(models, store.id, transaction);

    if (!record) {
      throw new Error('Store disappeared during verification transition');
    }

    return { store: record, changed: false };
  }

  const target = await requireVerificationStatus(models, data.verificationStatus, transaction);
  const verified = data.verificationStatus === STORE_VERIFICATION_VERIFIED;

  await store.update(
    {
      verificationStatusId: target.id,
      verifiedAt: verified ? data.now : null,
      verifiedByUserId: verified ? data.actorId : null,
      verificationNotes: data.notes,
    },
    { transaction },
  );
  await models.StoreVerificationEvent.create(
    {
      storeId: store.id,
      verificationStatusId: target.id,
      changedByUserId: data.actorId,
      notes: data.notes,
      createdAt: data.now,
    },
    { transaction },
  );

  const record = await loadStoreRecordById(models, store.id, transaction);

  if (!record) {
    throw new Error('Updated store could not be reloaded');
  }

  return { store: record, changed: true };
}

/**
 * Sequelize implementation of the store verification repository.
 */
export class SequelizeStoreVerificationRepository implements StoreVerificationRepository {
  /**
   * Creates a repository backed by store verification models.
   *
   * @param models - Store, verification status and verification event models.
   */
  public constructor(private readonly models: SequelizeStoreVerificationModels) {}

  /**
   * Lists verification events for a store in chronological order.
   *
   * @param storeId - Store identifier.
   * @returns Verification events with status names.
   */
  public async findEventsByStoreId(storeId: number): Promise<StoreVerificationEventRecord[]> {
    const events = (await this.models.StoreVerificationEvent.findAll({
      where: { storeId },
      include: [{ model: this.models.StoreVerificationStatus, as: 'verificationStatus' }],
      order: [
        ['createdAt', 'ASC'],
        ['id', 'ASC'],
      ],
    })) as EventWithStatus[];

    return events.map(toEventRecord);
  }

  /**
   * Applies a verification transition with a row lock inside a transaction.
   *
   * A same-status request returns the current store without updating notes,
   * verification metadata or inserting an audit event.
   *
   * @param data - Target status, actor, notes and timestamp.
   * @returns Updated store and change flag, or null when the store is absent.
   */
  public async applyVerification(
    data: ApplyStoreVerificationData,
  ): Promise<ApplyStoreVerificationResult | null> {
    const sequelize = requireVerificationSequelize(this.models);

    return sequelize.transaction(async (transaction) => {
      const store = await this.models.Store.findByPk(data.storeId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!store) {
        return null;
      }

      return applyLockedTransition(this.models, store, data, transaction);
    });
  }
}
