import type { PaymentMethodRecord } from './billing.types';

export interface PaymentMethodRepository {
  /**
   * Lists all payment methods.
   *
   * @returns Payment methods ordered by identifier.
   */
  findAll(): Promise<PaymentMethodRecord[]>;

  /**
   * Finds a payment method by primary key.
   *
   * @param id - Payment method identifier.
   * @returns Payment method record or null when absent.
   */
  findById(id: number): Promise<PaymentMethodRecord | null>;

  /**
   * Finds a payment method by unique name.
   *
   * @param name - Payment method name.
   * @returns Payment method record or null when absent.
   */
  findByName(name: string): Promise<PaymentMethodRecord | null>;
}
