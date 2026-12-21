import type { ModelStatic } from 'sequelize';
import type { PaymentMethod } from '../models/payment-method.model';
import type { PaymentMethodRepository } from './payment-method.repository';
import type { PaymentMethodRecord } from './billing.types';

export interface SequelizePaymentMethodRepositoryModels {
  PaymentMethod: ModelStatic<PaymentMethod>;
}

/**
 * Converts a Sequelize payment method instance into a plain record.
 *
 * @param instance - Persisted method instance.
 * @returns Plain method record.
 */
function toMethodRecord(instance: PaymentMethod): PaymentMethodRecord {
  return {
    id: instance.id,
    name: instance.name,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  };
}

/**
 * Sequelize implementation of the payment method catalog repository.
 */
export class SequelizePaymentMethodRepository implements PaymentMethodRepository {
  /**
   * Creates a repository backed by the payment method model.
   *
   * @param models - Payment method model.
   */
  public constructor(private readonly models: SequelizePaymentMethodRepositoryModels) {}

  /**
   * Lists all payment methods ordered by identifier.
   *
   * @returns Method records.
   */
  public async findAll(): Promise<PaymentMethodRecord[]> {
    const rows = await this.models.PaymentMethod.findAll({ order: [['id', 'ASC']] });
    return rows.map(toMethodRecord);
  }

  /**
   * Finds a method by primary key.
   *
   * @param id - Method identifier.
   * @returns Method record or null.
   */
  public async findById(id: number): Promise<PaymentMethodRecord | null> {
    const instance = await this.models.PaymentMethod.findByPk(id);
    return instance ? toMethodRecord(instance) : null;
  }

  /**
   * Finds a method by unique name.
   *
   * @param name - Method name.
   * @returns Method record or null.
   */
  public async findByName(name: string): Promise<PaymentMethodRecord | null> {
    const instance = await this.models.PaymentMethod.findOne({ where: { name } });
    return instance ? toMethodRecord(instance) : null;
  }
}
