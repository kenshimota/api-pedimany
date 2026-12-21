import type { PaymentStatusRecord } from './billing.types';

export interface PaymentStatusRepository {
  /**
   * Lists all payment statuses.
   *
   * @returns Payment statuses ordered by identifier.
   */
  findAll(): Promise<PaymentStatusRecord[]>;

  /**
   * Finds a payment status by primary key.
   *
   * @param id - Payment status identifier.
   * @returns Payment status record or null when absent.
   */
  findById(id: number): Promise<PaymentStatusRecord | null>;

  /**
   * Finds a payment status by unique name.
   *
   * @param name - Payment status name.
   * @returns Payment status record or null when absent.
   */
  findByName(name: string): Promise<PaymentStatusRecord | null>;
}
