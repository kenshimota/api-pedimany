import type {
  CreateRenderedServiceData,
  PaymentListQuery,
  PaymentListRepositoryResult,
  PaymentRecord,
  RegisterPaymentData,
  RegisterPaymentResult,
  RenderedServiceDetail,
  RenderedServiceListQuery,
  RenderedServiceListRepositoryResult,
  RenderedServiceRecord,
} from '../../src/billing/billing.types';
import { paymentStatusNameForAmount } from '../../src/billing/rendered-service.dates';
import {
  PaymentExceedsBalanceError,
  type RenderedServiceRepository,
} from '../../src/billing/rendered-service.repository';
import {
  buildFakePaymentRecord,
  resolveFakePaymentMethodName,
  selectFakeServicePayments,
} from './fakeRenderedServiceDetails';
import {
  matchesRenderedServiceFilters,
  matchesRenderedServiceScope,
} from './fakeRenderedServiceFilters';
import type { InMemoryPaymentMethodRepository } from './fakePaymentMethodRepository';
import type { InMemoryPaymentStatusRepository } from './fakePaymentStatusRepository';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');
const UPDATED_DATE = new Date('2026-01-02T00:00:00.000Z');

export interface SeedPaymentInput {
  id?: number;
  amountCents: number;
  paymentMethodId: number;
  paidAt: Date;
}

export interface SeedRenderedServiceInput {
  id?: number;
  storeId: number;
  appointmentId?: number | null;
  clientId: number;
  serviceId: number;
  priceCents: number;
  paidAmountCents?: number;
  paymentStatus?: string;
  issuedAt?: Date;
  notes?: string | null;
  payments?: SeedPaymentInput[];
}

/**
 * In-memory rendered service and payment repository used to test routes.
 */
export class InMemoryRenderedServiceRepository implements RenderedServiceRepository {
  public readonly records = new Map<number, RenderedServiceRecord>();
  public readonly payments: PaymentRecord[] = [];
  private nextRenderedServiceId = 1;
  private nextPaymentId = 1;

  /**
   * Creates a fake repository backed by billing catalog repositories.
   *
   * @param statusRepository - Fake payment status repository.
   * @param methodRepository - Fake payment method repository.
   */
  public constructor(
    private readonly statusRepository: InMemoryPaymentStatusRepository,
    private readonly methodRepository: InMemoryPaymentMethodRepository,
  ) {}

  /**
   * Seeds a rendered service and optional payments directly into memory.
   *
   * @param input - Rendered service fields to seed.
   * @returns Seeded rendered service record.
   */
  public seedRenderedService(input: SeedRenderedServiceInput): RenderedServiceRecord {
    const id = input.id ?? this.nextRenderedServiceId;
    this.nextRenderedServiceId = Math.max(this.nextRenderedServiceId, id + 1);
    const seededPayments = input.payments ?? [];
    const paidAmountCents =
      input.paidAmountCents ??
      seededPayments.reduce((sum, payment) => sum + payment.amountCents, 0);
    const statusName =
      input.paymentStatus ?? paymentStatusNameForAmount(paidAmountCents, input.priceCents);
    const status = this.statusRepository.findByNameSync(statusName);

    if (!status) {
      throw new Error(`Unknown seeded payment status: ${statusName}`);
    }

    const record: RenderedServiceRecord = {
      id,
      storeId: input.storeId,
      appointmentId: input.appointmentId ?? null,
      clientId: input.clientId,
      serviceId: input.serviceId,
      priceCents: input.priceCents,
      paidAmountCents,
      paymentStatusId: status.id,
      paymentStatus: status.name,
      issuedAt: input.issuedAt ? new Date(input.issuedAt.getTime()) : FIXED_DATE,
      notes: input.notes ?? null,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.records.set(id, record);

    for (const payment of seededPayments) {
      this.appendPaymentRecord({
        id: payment.id ?? this.nextPaymentId,
        renderedServiceId: id,
        amountCents: payment.amountCents,
        paymentMethodId: payment.paymentMethodId,
        paidAt: payment.paidAt,
      });
    }

    return { ...record };
  }

  /**
   * Persists a rendered service and optional initial payment.
   *
   * @param data - Normalized rendered service data.
   * @returns Created detail including applied payments.
   */
  public async create(data: CreateRenderedServiceData): Promise<RenderedServiceDetail> {
    const statusName = this.statusRepository.resolveNameSync(data.paymentStatusId);

    if (!statusName) {
      throw new Error(`Unknown payment status id: ${data.paymentStatusId}`);
    }

    const record: RenderedServiceRecord = {
      id: this.nextRenderedServiceId,
      storeId: data.storeId,
      appointmentId: data.appointmentId,
      clientId: data.clientId,
      serviceId: data.serviceId,
      priceCents: data.priceCents,
      paidAmountCents: data.paidAmountCents,
      paymentStatusId: data.paymentStatusId,
      paymentStatus: statusName,
      issuedAt: new Date(data.issuedAt.getTime()),
      notes: data.notes,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.nextRenderedServiceId += 1;
    this.records.set(record.id, record);

    if (data.initialPayment) {
      this.appendPaymentRecord({
        id: this.nextPaymentId,
        renderedServiceId: record.id,
        amountCents: data.initialPayment.amountCents,
        paymentMethodId: data.initialPayment.paymentMethodId,
        paidAt: data.initialPayment.paidAt,
      });
    }

    return this.buildDetail(record);
  }

  /**
   * Finds a rendered service detail by identifier.
   *
   * @param id - Rendered service identifier.
   * @returns Detail including ordered payments or null.
   */
  public async findById(id: number): Promise<RenderedServiceDetail | null> {
    const record = this.records.get(id);
    return record ? this.buildDetail(record) : null;
  }

  /**
   * Applies filters, scope, sorting and pagination in memory.
   *
   * @param query - Filters, scope and pagination.
   * @returns Matching rows and total count.
   */
  public async findMany(
    query: RenderedServiceListQuery,
  ): Promise<RenderedServiceListRepositoryResult> {
    const { filter, scope } = query;
    const filtered = [...this.records.values()]
      .filter((row) => matchesRenderedServiceFilters(row, filter))
      .filter((row) => matchesRenderedServiceScope(row, scope))
      .sort(
        (left, right) => right.issuedAt.getTime() - left.issuedAt.getTime() || right.id - left.id,
      );

    return {
      rows: filtered.slice(query.offset, query.offset + query.limit).map((row) => ({ ...row })),
      count: filtered.length,
    };
  }

  /**
   * Registers a payment and updates paid amount and status consistently.
   *
   * @param id - Rendered service identifier.
   * @param data - Payment data and status identifiers.
   * @returns Created payment and updated detail, or null.
   */
  public async registerPayment(
    id: number,
    data: RegisterPaymentData,
  ): Promise<RegisterPaymentResult | null> {
    const existing = this.records.get(id);

    if (!existing) {
      return null;
    }

    const nextPaid = existing.paidAmountCents + data.amountCents;

    if (nextPaid > existing.priceCents) {
      throw new PaymentExceedsBalanceError();
    }

    const statusName = paymentStatusNameForAmount(nextPaid, existing.priceCents);
    const statusId = data.statusIds[statusName];
    const resolvedStatusName = this.statusRepository.resolveNameSync(statusId);

    if (!resolvedStatusName) {
      throw new Error(`Unknown payment status id: ${statusId}`);
    }

    const payment = this.appendPaymentRecord({
      id: this.nextPaymentId,
      renderedServiceId: id,
      amountCents: data.amountCents,
      paymentMethodId: data.paymentMethodId,
      paidAt: data.paidAt,
    });
    const updated: RenderedServiceRecord = {
      ...existing,
      paidAmountCents: nextPaid,
      paymentStatusId: statusId,
      paymentStatus: resolvedStatusName,
      updatedAt: UPDATED_DATE,
    };
    this.records.set(id, updated);

    return { payment: { ...payment }, renderedService: this.buildDetail(updated) };
  }

  /**
   * Lists payments for a rendered service ordered by payment date.
   *
   * @param query - Rendered service identifier and pagination.
   * @returns Matching payments and total count.
   */
  public async findPayments(query: PaymentListQuery): Promise<PaymentListRepositoryResult> {
    const filtered = selectFakeServicePayments(this.payments, query.renderedServiceId);

    return {
      rows: filtered.slice(query.offset, query.offset + query.limit),
      count: filtered.length,
    };
  }

  /**
   * Appends a payment record with resolved method name.
   *
   * @param input - Payment fields without method name.
   * @returns Stored payment record.
   */
  private appendPaymentRecord(input: {
    id: number;
    renderedServiceId: number;
    amountCents: number;
    paymentMethodId: number;
    paidAt: Date;
  }): PaymentRecord {
    const paymentMethod = resolveFakePaymentMethodName(
      this.methodRepository,
      input.paymentMethodId,
    );
    this.nextPaymentId = Math.max(this.nextPaymentId, input.id + 1);
    const record = buildFakePaymentRecord({ ...input, paymentMethod });
    this.payments.push(record);
    return record;
  }

  /**
   * Builds a detail record with its ordered payments.
   *
   * @param record - Stored rendered service record.
   * @returns Rendered service detail.
   */
  private buildDetail(record: RenderedServiceRecord): RenderedServiceDetail {
    return { ...record, payments: selectFakeServicePayments(this.payments, record.id) };
  }
}
