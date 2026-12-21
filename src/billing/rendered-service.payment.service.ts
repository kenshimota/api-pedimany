import type { AuthenticatedActor } from '../auth/actor';
import { buildPagination, calculateOffset } from '../catalog/catalog.pagination';
import type { RenderedServicePaymentServiceDependencies } from './billing.dependencies';
import type { PaymentListResult, RegisterPaymentResult } from './billing.types';
import {
  assertBillingReadAccess,
  assertBillingWriteAccess,
  canAccessRenderedService,
  canManageRenderedService,
} from './rendered-service.policy';
import { assertNotFuture } from './rendered-service.dates';
import { parsePaymentListQuery } from './rendered-service.list-query';
import { assertPaymentMethodExists, resolvePaymentStatusIds } from './rendered-service.references';
import {
  createPaymentExceedsBalanceError,
  createRenderedServiceNotFoundError,
  rethrowRenderedServiceRepositoryError,
} from './rendered-service.support';
import { parseRegisterPaymentInput, parseRenderedServiceId } from './rendered-service.validation';

/**
 * Application service implementing payment registration and listing.
 */
export class RenderedServicePaymentService {
  /**
   * Creates a payment service backed by injected dependencies.
   *
   * @param dependencies - Repositories and clock.
   */
  public constructor(private readonly dependencies: RenderedServicePaymentServiceDependencies) {}

  /**
   * Registers a partial or full payment on a rendered service accessible to staff.
   *
   * The repository revalidates the balance and updates status inside a row-locked
   * transaction to prevent concurrent overpayments.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw rendered service identifier.
   * @param payload - Raw payment request body.
   * @returns Created payment and updated rendered service detail.
   */
  public async addPayment(
    actor: AuthenticatedActor,
    rawId: unknown,
    payload: unknown,
  ): Promise<RegisterPaymentResult> {
    assertBillingWriteAccess(actor);
    const id = parseRenderedServiceId(rawId);
    const existing = await this.dependencies.repository.findById(id);

    if (!existing || !canManageRenderedService(actor, existing)) {
      throw createRenderedServiceNotFoundError();
    }

    const input = parseRegisterPaymentInput(payload);
    const now = this.dependencies.clock();
    const paidAt = input.paidAt ?? now;
    assertNotFuture(paidAt, now, 'paidAt');
    await assertPaymentMethodExists(this.dependencies.methodRepository, input.paymentMethodId);

    if (existing.paidAmountCents + input.amountCents > existing.priceCents) {
      throw createPaymentExceedsBalanceError();
    }

    const statusIds = await resolvePaymentStatusIds(this.dependencies.statusRepository);

    try {
      const result = await this.dependencies.repository.registerPayment(id, {
        amountCents: input.amountCents,
        paymentMethodId: input.paymentMethodId,
        paidAt,
        statusIds,
      });

      if (!result) {
        throw createRenderedServiceNotFoundError();
      }

      return result;
    } catch (error) {
      rethrowRenderedServiceRepositoryError(error);
    }
  }

  /**
   * Lists payments applied to a rendered service visible to the actor.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw rendered service identifier.
   * @param query - Raw pagination query parameters.
   * @returns Paginated payments in payment-date order.
   */
  public async listPayments(
    actor: AuthenticatedActor,
    rawId: unknown,
    query: unknown,
  ): Promise<PaymentListResult> {
    assertBillingReadAccess(actor);
    const id = parseRenderedServiceId(rawId);
    const existing = await this.dependencies.repository.findById(id);

    if (!existing || !canAccessRenderedService(actor, existing)) {
      throw createRenderedServiceNotFoundError();
    }

    const input = parsePaymentListQuery(query);
    const result = await this.dependencies.repository.findPayments({
      renderedServiceId: id,
      limit: input.pageSize,
      offset: calculateOffset(input.page, input.pageSize),
    });

    return {
      data: result.rows,
      pagination: buildPagination(input.page, input.pageSize, result.count),
    };
  }
}
