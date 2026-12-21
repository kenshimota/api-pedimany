import { ForeignKeyConstraintError, type Sequelize } from 'sequelize';
import type {
  CreateRenderedServiceData,
  PaymentListQuery,
  PaymentListRepositoryResult,
  RegisterPaymentData,
  RegisterPaymentResult,
  RenderedServiceDetail,
  RenderedServiceListQuery,
  RenderedServiceListRepositoryResult,
} from './billing.types';
import { paymentStatusNameForAmount } from './rendered-service.dates';
import {
  InvalidRenderedServiceReferenceError,
  PaymentExceedsBalanceError,
  type RenderedServiceRepository,
} from './rendered-service.repository';
import { buildRenderedServiceListWhere } from './sequelize.rendered-service.filters';
import {
  loadPaymentRecord,
  loadRenderedServiceDetail,
  paymentMethodInclude,
  renderedServiceStatusInclude,
  type RenderedServiceLoaderModels,
} from './sequelize.rendered-service.loader';
import {
  toPaymentRecord,
  toRenderedServiceRecord,
  type PaymentWithMethod,
  type RenderedServiceWithAssociations,
} from './sequelize.rendered-service.mapper';

export type SequelizeRenderedServiceRepositoryModels = RenderedServiceLoaderModels;

/**
 * Sequelize implementation of the rendered service and payment repository.
 */
export class SequelizeRenderedServiceRepository implements RenderedServiceRepository {
  /**
   * Creates a repository backed by billing models.
   *
   * @param models - Rendered service, payment and catalog models.
   */
  public constructor(private readonly models: SequelizeRenderedServiceRepositoryModels) {}

  /**
   * Persists a rendered service and its optional initial payment atomically.
   *
   * @param data - Normalized rendered service and initial payment fields.
   * @returns Created rendered service detail including applied payments.
   */
  public async create(data: CreateRenderedServiceData): Promise<RenderedServiceDetail> {
    const sequelize = this.getSequelize();

    try {
      const detail = await sequelize.transaction(async (transaction) => {
        const created = await this.models.RenderedService.create(
          {
            storeId: data.storeId,
            appointmentId: data.appointmentId,
            clientId: data.clientId,
            serviceId: data.serviceId,
            priceCents: data.priceCents,
            paidAmountCents: data.paidAmountCents,
            paymentStatusId: data.paymentStatusId,
            issuedAt: data.issuedAt,
            notes: data.notes,
          },
          { transaction },
        );

        if (data.initialPayment) {
          await this.models.Payment.create(
            {
              renderedServiceId: created.id,
              amountCents: data.initialPayment.amountCents,
              paymentMethodId: data.initialPayment.paymentMethodId,
              paidAt: data.initialPayment.paidAt,
            },
            { transaction },
          );
        }

        return loadRenderedServiceDetail(this.models, created.id, {
          transaction,
          withPayments: true,
        });
      });

      if (!detail) {
        throw new Error('Created rendered service could not be reloaded');
      }

      return detail;
    } catch (error) {
      if (error instanceof ForeignKeyConstraintError) {
        throw new InvalidRenderedServiceReferenceError();
      }
      throw error;
    }
  }

  /**
   * Finds a rendered service by primary key including its applied payments.
   *
   * @param id - Rendered service identifier.
   * @returns Rendered service detail or null when absent.
   */
  public async findById(id: number): Promise<RenderedServiceDetail | null> {
    return loadRenderedServiceDetail(this.models, id, { withPayments: true });
  }

  /**
   * Lists rendered services matching filters, scope and pagination.
   *
   * @param query - Filters, role scope and pagination.
   * @returns Matching rows and total count.
   */
  public async findMany(
    query: RenderedServiceListQuery,
  ): Promise<RenderedServiceListRepositoryResult> {
    const where = buildRenderedServiceListWhere(query);
    const result = await this.models.RenderedService.findAndCountAll({
      where,
      include: [renderedServiceStatusInclude(this.models)],
      limit: query.limit,
      offset: query.offset,
      order: [
        ['issuedAt', 'DESC'],
        ['id', 'DESC'],
      ],
    });

    return {
      rows: result.rows.map((row) =>
        toRenderedServiceRecord(row as RenderedServiceWithAssociations),
      ),
      count: result.count,
    };
  }

  /**
   * Registers a payment under a row lock and updates paid amount and status.
   *
   * @param id - Rendered service identifier.
   * @param data - Payment fields and payment status identifiers.
   * @returns Created payment and updated detail, or null when absent.
   */
  public async registerPayment(
    id: number,
    data: RegisterPaymentData,
  ): Promise<RegisterPaymentResult | null> {
    const sequelize = this.getSequelize();

    try {
      return await sequelize.transaction(async (transaction) => {
        const instance = await this.models.RenderedService.findByPk(id, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (!instance) {
          return null;
        }

        const nextPaid = instance.paidAmountCents + data.amountCents;

        if (nextPaid > instance.priceCents) {
          throw new PaymentExceedsBalanceError();
        }

        const statusName = paymentStatusNameForAmount(nextPaid, instance.priceCents);
        const paymentInstance = await this.models.Payment.create(
          {
            renderedServiceId: id,
            amountCents: data.amountCents,
            paymentMethodId: data.paymentMethodId,
            paidAt: data.paidAt,
          },
          { transaction },
        );
        await instance.update(
          { paidAmountCents: nextPaid, paymentStatusId: data.statusIds[statusName] },
          { transaction },
        );

        const payment = await loadPaymentRecord(this.models, paymentInstance.id, transaction);
        const renderedService = await loadRenderedServiceDetail(this.models, id, {
          transaction,
          withPayments: true,
        });

        if (!payment || !renderedService) {
          throw new Error('Registered payment could not be reloaded');
        }

        return { payment, renderedService };
      });
    } catch (error) {
      if (error instanceof ForeignKeyConstraintError) {
        throw new InvalidRenderedServiceReferenceError();
      }
      throw error;
    }
  }

  /**
   * Lists payments applied to a rendered service with pagination.
   *
   * @param query - Rendered service identifier and pagination.
   * @returns Matching payments and total count.
   */
  public async findPayments(query: PaymentListQuery): Promise<PaymentListRepositoryResult> {
    const result = await this.models.Payment.findAndCountAll({
      where: { renderedServiceId: query.renderedServiceId },
      include: [paymentMethodInclude(this.models)],
      limit: query.limit,
      offset: query.offset,
      order: [
        ['paidAt', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    return {
      rows: result.rows.map((row) => toPaymentRecord(row as PaymentWithMethod)),
      count: result.count,
    };
  }

  /**
   * Returns the Sequelize instance bound to the rendered service model.
   *
   * @returns Bound Sequelize instance.
   */
  private getSequelize(): Sequelize {
    const sequelize = this.models.RenderedService.sequelize;

    if (!sequelize) {
      throw new Error('RenderedService model is not bound to a Sequelize instance');
    }

    return sequelize;
  }
}
