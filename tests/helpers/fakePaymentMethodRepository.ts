import type { PaymentMethodRepository } from '../../src/billing/payment-method.repository';
import type { PaymentMethodRecord } from '../../src/billing/billing.types';

const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');
const DEFAULT_METHOD_NAMES = ['cash', 'card', 'transfer'];

/**
 * In-memory payment method repository used to test billing routes without PostgreSQL.
 */
export class InMemoryPaymentMethodRepository implements PaymentMethodRepository {
  public readonly records = new Map<number, PaymentMethodRecord>();
  private nextMethodId = 1;

  /**
   * Creates the fake repository seeded with the standard payment methods.
   */
  public constructor() {
    for (const name of DEFAULT_METHOD_NAMES) {
      this.seedMethod(name);
    }
  }

  /**
   * Seeds a method record into memory.
   *
   * @param name - Method name.
   * @param id - Optional explicit identifier.
   * @returns Seeded method record.
   */
  public seedMethod(name: string, id?: number): PaymentMethodRecord {
    const methodId = id ?? this.nextMethodId;
    this.nextMethodId = Math.max(this.nextMethodId, methodId + 1);
    const record: PaymentMethodRecord = {
      id: methodId,
      name,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    this.records.set(methodId, record);
    return { ...record };
  }

  /**
   * Resolves a method name synchronously for fake records.
   *
   * @param id - Method identifier.
   * @returns Method name or undefined.
   */
  public resolveNameSync(id: number): string | undefined {
    return this.records.get(id)?.name;
  }

  /**
   * Lists all methods ordered by identifier.
   *
   * @returns Method records.
   */
  public async findAll(): Promise<PaymentMethodRecord[]> {
    return [...this.records.values()]
      .sort((left, right) => left.id - right.id)
      .map((record) => ({ ...record }));
  }

  /**
   * Finds a method by identifier.
   *
   * @param id - Method identifier.
   * @returns Method record or null.
   */
  public async findById(id: number): Promise<PaymentMethodRecord | null> {
    const record = this.records.get(id);
    return record ? { ...record } : null;
  }

  /**
   * Finds a method by name.
   *
   * @param name - Method name.
   * @returns Method record or null.
   */
  public async findByName(name: string): Promise<PaymentMethodRecord | null> {
    const found = [...this.records.values()].find((record) => record.name === name);
    return found ? { ...found } : null;
  }
}
