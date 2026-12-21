import type { FindOptions, Includeable, ModelStatic, Transaction } from 'sequelize';
import type { PaymentMethod } from '../models/payment-method.model';
import type { PaymentStatus } from '../models/payment-status.model';
import type { Payment } from '../models/payment.model';
import type { RenderedService } from '../models/rendered-service.model';
import type { PaymentRecord, RenderedServiceDetail } from './billing.types';
import {
  toPaymentRecord,
  toRenderedServiceDetail,
  toRenderedServiceRecord,
  type PaymentWithMethod,
  type RenderedServiceWithAssociations,
} from './sequelize.rendered-service.mapper';

export interface RenderedServiceLoaderModels {
  RenderedService: ModelStatic<RenderedService>;
  Payment: ModelStatic<Payment>;
  PaymentStatus: ModelStatic<PaymentStatus>;
  PaymentMethod: ModelStatic<PaymentMethod>;
}

export interface LoadRenderedServiceDetailOptions {
  transaction?: Transaction;
  withPayments: boolean;
}

/**
 * Builds the include entry for the payment status association.
 *
 * @param models - Billing models.
 * @returns Sequelize include entry.
 */
export function renderedServiceStatusInclude(models: RenderedServiceLoaderModels): Includeable {
  return { model: models.PaymentStatus, as: 'paymentStatus', attributes: ['id', 'name'] };
}

/**
 * Builds the include entry for the payment method association.
 *
 * @param models - Billing models.
 * @returns Sequelize include entry.
 */
export function paymentMethodInclude(models: RenderedServiceLoaderModels): Includeable {
  return { model: models.PaymentMethod, as: 'paymentMethod', attributes: ['id', 'name'] };
}

/**
 * Builds the include entry for the payments association with methods.
 *
 * @param models - Billing models.
 * @returns Sequelize include entry.
 */
function paymentsInclude(models: RenderedServiceLoaderModels): Includeable {
  return {
    model: models.Payment,
    as: 'payments',
    include: [paymentMethodInclude(models)],
  };
}

/**
 * Builds the payment ordering used for rendered service detail responses.
 *
 * @param models - Billing models.
 * @returns Sequelize order entries for nested payments.
 */
function paymentOrder(models: RenderedServiceLoaderModels): NonNullable<FindOptions['order']> {
  return [
    [{ model: models.Payment, as: 'payments' }, 'paidAt', 'ASC'],
    [{ model: models.Payment, as: 'payments' }, 'id', 'ASC'],
  ];
}

/**
 * Loads a rendered service with status and optional ordered payments.
 *
 * @param models - Billing models.
 * @param id - Rendered service identifier.
 * @param options - Transaction and whether to include payments.
 * @returns Rendered service detail or null when absent.
 */
export async function loadRenderedServiceDetail(
  models: RenderedServiceLoaderModels,
  id: number,
  options: LoadRenderedServiceDetailOptions,
): Promise<RenderedServiceDetail | null> {
  const include = options.withPayments
    ? [renderedServiceStatusInclude(models), paymentsInclude(models)]
    : [renderedServiceStatusInclude(models)];
  const instance = await models.RenderedService.findByPk(id, {
    include,
    order: options.withPayments ? paymentOrder(models) : undefined,
    transaction: options.transaction,
  });

  if (!instance) {
    return null;
  }

  const cast = instance as RenderedServiceWithAssociations;
  return options.withPayments
    ? toRenderedServiceDetail(cast)
    : { ...toRenderedServiceRecord(cast), payments: [] };
}

/**
 * Loads a payment with its method association.
 *
 * @param models - Billing models.
 * @param id - Payment identifier.
 * @param transaction - Active transaction.
 * @returns Payment record or null when absent.
 */
export async function loadPaymentRecord(
  models: RenderedServiceLoaderModels,
  id: number,
  transaction: Transaction,
): Promise<PaymentRecord | null> {
  const instance = await models.Payment.findByPk(id, {
    include: [paymentMethodInclude(models)],
    transaction,
  });

  return instance ? toPaymentRecord(instance as PaymentWithMethod) : null;
}
