import type { AuthenticatedActor } from '../auth/actor';
import type { PaymentMethodRepository } from './payment-method.repository';
import type { PaymentStatusRepository } from './payment-status.repository';
import type { PaymentMethodRecord, PaymentStatusRecord } from './billing.types';
import { assertBillingReadAccess } from './rendered-service.policy';

/**
 * Application service exposing the read-only payment status catalog.
 */
export class PaymentStatusService {
  /**
   * Creates a status catalog service backed by a repository.
   *
   * @param repository - Payment status repository.
   */
  public constructor(private readonly repository: PaymentStatusRepository) {}

  /**
   * Lists payment statuses for any authenticated billing actor.
   *
   * @param actor - Authenticated actor.
   * @returns Status catalog records.
   */
  public async list(actor: AuthenticatedActor): Promise<PaymentStatusRecord[]> {
    assertBillingReadAccess(actor);
    return this.repository.findAll();
  }
}

/**
 * Application service exposing the read-only payment method catalog.
 */
export class PaymentMethodService {
  /**
   * Creates a method catalog service backed by a repository.
   *
   * @param repository - Payment method repository.
   */
  public constructor(private readonly repository: PaymentMethodRepository) {}

  /**
   * Lists payment methods for any authenticated billing actor.
   *
   * @param actor - Authenticated actor.
   * @returns Method catalog records.
   */
  public async list(actor: AuthenticatedActor): Promise<PaymentMethodRecord[]> {
    assertBillingReadAccess(actor);
    return this.repository.findAll();
  }
}
