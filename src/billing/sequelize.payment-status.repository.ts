import type { ModelStatic } from 'sequelize';
import type { PaymentStatus } from '../models/payment-status.model';
import type { PaymentStatusRepository } from './payment-status.repository';
import type { PaymentStatusRecord } from './billing.types';

export interface SequelizePaymentStatusRepositoryModels {
  PaymentStatus: ModelStatic<PaymentStatus>;
}

/**
 * Converts a Sequelize payment status instance into a plain record.
 *
 * @param instance - Persisted status instance.
 * @returns Plain status record.
 */
function toStatusRecord(instance: PaymentStatus): PaymentStatusRecord {
  return {
    id: instance.id,
    name: instance.name,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Sequelize implementation of the payment status catalog repository.
 */
export class SequelizePaymentStatusRepository implements PaymentStatusRepository {
  /**
   * Creates a repository backed by the payment status model.
   *
   * @param models - Payment status model.
   */
  public constructor(private readonly models: SequelizePaymentStatusRepositoryModels) {}

  /**
   * Lists all payment statuses ordered by identifier.
   *
   * @returns Status records.
   */
  public async findAll(): Promise<PaymentStatusRecord[]> {
    const rows = await this.models.PaymentStatus.findAll({ order: [['id', 'ASC']] });
    return rows.map(toStatusRecord);
  }

  /**
   * Finds a status by primary key.
   *
   * @param id - Status identifier.
   * @returns Status record or null.
   */
  public async findById(id: number): Promise<PaymentStatusRecord | null> {
    const instance = await this.models.PaymentStatus.findByPk(id);
    return instance ? toStatusRecord(instance) : null;
  }

  /**
   * Finds a status by unique name.
   *
   * @param name - Status name.
   * @returns Status record or null.
   */
  public async findByName(name: string): Promise<PaymentStatusRecord | null> {
    const instance = await this.models.PaymentStatus.findOne({ where: { name } });
    return instance ? toStatusRecord(instance) : null;
  }
}
