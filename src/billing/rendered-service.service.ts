import type { AuthenticatedActor } from '../auth/actor';
import { buildPagination, calculateOffset } from '../catalog/catalog.pagination';
import { loadClientForStore, loadServiceForStore } from '../appointments/appointment.references';
import type { RenderedServiceServiceDependencies } from './billing.dependencies';
import type { RenderedServiceDetail, RenderedServiceListResult } from './billing.types';
import {
  assertBillingReadAccess,
  assertBillingWriteAccess,
  assertCanSearchRenderedServiceNotes,
  canAccessRenderedService,
  resolveRenderedServiceCreateStoreId,
  resolveRenderedServiceListScope,
  sanitizeRenderedServiceForActor,
} from './rendered-service.policy';
import { assertNotFuture, paymentStatusNameForAmount } from './rendered-service.dates';
import { parseRenderedServiceListQuery } from './rendered-service.list-query';
import {
  assertAppointmentBelongsToStoreAndClient,
  assertPaymentMethodExists,
  resolveListIssuedRange,
  resolveListPaymentStatusId,
  resolvePaymentStatusIds,
} from './rendered-service.references';
import {
  createPaymentExceedsBalanceError,
  createRenderedServiceNotFoundError,
  rethrowRenderedServiceRepositoryError,
} from './rendered-service.support';
import {
  parseCreateRenderedServiceInput,
  parseRenderedServiceId,
} from './rendered-service.validation';

/**
 * Application service implementing rendered service issuance, listing and detail.
 */
export class RenderedServiceService {
  /**
   * Creates a rendered service service backed by injected dependencies.
   *
   * @param dependencies - Repositories and clock.
   */
  public constructor(private readonly dependencies: RenderedServiceServiceDependencies) {}

  /**
   * Emits a rendered service, optionally applying an initial payment atomically.
   *
   * @param actor - Authenticated actor.
   * @param payload - Raw request body.
   * @returns Created rendered service detail including applied payments.
   */
  public async create(actor: AuthenticatedActor, payload: unknown): Promise<RenderedServiceDetail> {
    assertBillingWriteAccess(actor);
    const input = parseCreateRenderedServiceInput(payload);
    const storeId = resolveRenderedServiceCreateStoreId(actor, input.storeId);

    await loadClientForStore(this.dependencies.clientRepository, input.clientId, storeId, true);
    const service = await loadServiceForStore(
      this.dependencies.serviceRepository,
      input.serviceId,
      storeId,
      true,
    );

    if (input.appointmentId !== undefined) {
      await assertAppointmentBelongsToStoreAndClient(
        this.dependencies.appointmentRepository,
        input.appointmentId,
        storeId,
        input.clientId,
      );
    }

    if (input.paymentMethodId !== undefined) {
      await assertPaymentMethodExists(this.dependencies.methodRepository, input.paymentMethodId);
    }

    const priceCents = service.priceCents;

    if (input.paidAmountCents > priceCents) {
      throw createPaymentExceedsBalanceError();
    }

    const now = this.dependencies.clock();
    const issuedAt = input.issuedAt ?? now;
    assertNotFuture(issuedAt, now, 'issuedAt');

    const statusIds = await resolvePaymentStatusIds(this.dependencies.statusRepository);
    const statusName = paymentStatusNameForAmount(input.paidAmountCents, priceCents);
    const initialPayment =
      input.paidAmountCents > 0 && input.paymentMethodId !== undefined
        ? {
            amountCents: input.paidAmountCents,
            paymentMethodId: input.paymentMethodId,
            paidAt: issuedAt,
          }
        : undefined;

    try {
      return await this.dependencies.repository.create({
        storeId,
        appointmentId: input.appointmentId ?? null,
        clientId: input.clientId,
        serviceId: input.serviceId,
        priceCents,
        paidAmountCents: input.paidAmountCents,
        paymentStatusId: statusIds[statusName],
        issuedAt,
        notes: input.notes,
        initialPayment,
      });
    } catch (error) {
      rethrowRenderedServiceRepositoryError(error);
    }
  }

  /**
   * Lists rendered services visible to the actor with filters and pagination.
   *
   * @param actor - Authenticated actor.
   * @param query - Raw Express query parameters.
   * @returns Paginated rendered service list.
   */
  public async list(actor: AuthenticatedActor, query: unknown): Promise<RenderedServiceListResult> {
    assertBillingReadAccess(actor);
    const input = parseRenderedServiceListQuery(query);
    const scope = resolveRenderedServiceListScope(actor, {
      storeId: input.storeId,
      clientId: input.clientId,
    });

    if (input.search !== undefined) {
      assertCanSearchRenderedServiceNotes(actor, scope);
    }

    const paymentStatusId = await resolveListPaymentStatusId(
      this.dependencies.statusRepository,
      input,
    );

    if (scope.clientIds && scope.clientIds.length === 0 && !scope.unionScope) {
      return { data: [], pagination: buildPagination(input.page, input.pageSize, 0) };
    }

    const range = resolveListIssuedRange(input);
    const result = await this.dependencies.repository.findMany({
      filter: {
        storeId: input.storeId,
        clientId: input.clientId,
        appointmentId: input.appointmentId,
        serviceId: input.serviceId,
        paymentStatusId,
        issuedFrom: range.issuedFrom,
        issuedTo: range.issuedTo,
        unpaid: input.unpaid,
        search: input.search,
      },
      scope,
      limit: input.pageSize,
      offset: calculateOffset(input.page, input.pageSize),
    });

    return {
      data: result.rows.map((row) => sanitizeRenderedServiceForActor(actor, row)),
      pagination: buildPagination(input.page, input.pageSize, result.count),
    };
  }

  /**
   * Obtains a rendered service detail when it is inside the actor scope.
   *
   * @param actor - Authenticated actor.
   * @param rawId - Raw route identifier.
   * @returns Rendered service detail including ordered payments.
   */
  public async get(actor: AuthenticatedActor, rawId: unknown): Promise<RenderedServiceDetail> {
    assertBillingReadAccess(actor);
    const detail = await this.dependencies.repository.findById(parseRenderedServiceId(rawId));

    if (!detail || !canAccessRenderedService(actor, detail)) {
      throw createRenderedServiceNotFoundError();
    }

    return sanitizeRenderedServiceForActor(actor, detail);
  }
}
