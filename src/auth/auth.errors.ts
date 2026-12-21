import { HttpError } from '../errors/httpError';
import {
  DuplicateUserEmailError,
  InvalidUserReferenceError,
  InvalidUserRoleError,
} from '../users/user.repository';

/**
 * Builds the generic invalid credentials error.
 *
 * @returns HTTP 401 error with a message that does not reveal account state.
 */
export function invalidCredentialsError(): HttpError {
  return new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
}

/**
 * Builds the generic unverifiable client link error.
 *
 * @returns HTTP 400 error without revealing which field failed.
 */
export function invalidClientLinkError(): HttpError {
  return new HttpError(400, 'INVALID_CLIENT_LINK', 'Client link could not be verified');
}

/**
 * Builds a rate-limit error including the Retry-After response header.
 *
 * @param retryAfterSeconds - Seconds until the caller may retry.
 * @param message - Safe client-facing message.
 * @returns HTTP 429 error.
 */
export function rateLimitError(retryAfterSeconds: number, message: string): HttpError {
  return new HttpError(429, 'TOO_MANY_ATTEMPTS', message, {
    'Retry-After': String(Math.max(1, retryAfterSeconds)),
  });
}

/**
 * Maps repository errors raised while creating a client account.
 *
 * @param error - Error thrown by the repository.
 * @throws HttpError 409 when the email is already registered.
 */
export function rethrowRegistrationError(error: unknown): never {
  if (error instanceof DuplicateUserEmailError) {
    throw new HttpError(409, 'EMAIL_ALREADY_REGISTERED', 'Email is already registered');
  }

  if (error instanceof InvalidUserReferenceError) {
    throw invalidClientLinkError();
  }

  if (error instanceof InvalidUserRoleError) {
    throw new Error('Client role is not seeded');
  }

  throw error;
}
