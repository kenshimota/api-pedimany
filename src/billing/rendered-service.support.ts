import { HttpError } from '../errors/httpError';
import {
  InvalidRenderedServiceReferenceError,
  PaymentExceedsBalanceError,
} from './rendered-service.repository';

/**
 * Builds the rendered service not-found error used for missing and out-of-scope records.
 *
 * @returns HTTP 404 rendered service not found error.
 */
export function createRenderedServiceNotFoundError(): HttpError {
  return new HttpError(404, 'RENDERED_SERVICE_NOT_FOUND', 'Rendered service not found');
}

/**
 * Builds the overpayment conflict error shared by emission and payment flows.
 *
 * @returns HTTP 409 payment exceeds balance error.
 */
export function createPaymentExceedsBalanceError(): HttpError {
  return new HttpError(
    409,
    'PAYMENT_EXCEEDS_BALANCE',
    'Payment exceeds the pending balance of the rendered service',
  );
}

/**
 * Converts known rendered service repository errors into safe HTTP errors.
 *
 * @param error - Error thrown by the repository.
 * @throws HttpError 409 for overpayments.
 * @throws HttpError 400 for invalid foreign key references.
 */
export function rethrowRenderedServiceRepositoryError(error: unknown): never {
  if (error instanceof PaymentExceedsBalanceError) {
    throw createPaymentExceedsBalanceError();
  }

  if (error instanceof InvalidRenderedServiceReferenceError) {
    throw new HttpError(400, 'INVALID_REFERENCE', 'Referenced record does not exist');
  }

  throw error;
}
