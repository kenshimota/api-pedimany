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

/**
 * Domain error raised when a payment would exceed the rendered service price.
 */
export class PaymentExceedsBalanceError extends Error {
  /**
   * Creates an overpayment conflict error.
   */
  constructor() {
    super('Payment exceeds the pending balance');
    this.name = 'PaymentExceedsBalanceError';
  }
}

/**
 * Domain error raised when a billing write references a missing foreign key.
 */
export class InvalidRenderedServiceReferenceError extends Error {
  /**
   * Creates an invalid reference error.
   */
  constructor() {
    super('Rendered service reference does not exist');
    this.name = 'InvalidRenderedServiceReferenceError';
  }
}

export interface RenderedServiceRepository {
  /**
   * Persists a rendered service and its optional initial payment atomically.
   *
   * @param data - Normalized rendered service and initial payment fields.
   * @returns Created rendered service detail including applied payments.
   */
  create(data: CreateRenderedServiceData): Promise<RenderedServiceDetail>;

  /**
   * Finds a rendered service by primary key including its applied payments.
   *
   * @param id - Rendered service identifier.
   * @returns Rendered service detail or null when absent.
   */
  findById(id: number): Promise<RenderedServiceDetail | null>;

  /**
   * Lists rendered services matching filters, scope and pagination.
   *
   * @param query - Filters, role scope and pagination.
   * @returns Matching rows without nested payments and total count.
   */
  findMany(query: RenderedServiceListQuery): Promise<RenderedServiceListRepositoryResult>;

  /**
   * Registers a payment atomically, locking the rendered service row to
   * prevent concurrent overpayments, and updates paid amount and status.
   *
   * @param id - Rendered service identifier.
   * @param data - Payment fields and payment status identifiers.
   * @returns Created payment and updated rendered service detail, or null.
   */
  registerPayment(id: number, data: RegisterPaymentData): Promise<RegisterPaymentResult | null>;

  /**
   * Lists payments applied to a rendered service with pagination.
   *
   * @param query - Rendered service identifier and pagination.
   * @returns Matching payments and total count.
   */
  findPayments(query: PaymentListQuery): Promise<PaymentListRepositoryResult>;
}
