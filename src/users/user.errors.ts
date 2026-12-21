import { validationError } from '../catalog/catalog.validation';
import { HttpError } from '../errors/httpError';
import {
  DuplicateUserEmailError,
  InvalidUserReferenceError,
  InvalidUserRoleError,
} from './user.repository';

/**
 * Maps repository errors to safe HTTP errors.
 *
 * @param error - Error thrown by the user repository.
 * @throws HttpError 409 for duplicate emails and 400 for invalid references.
 */
export function rethrowUserRepositoryError(error: unknown): never {
  if (error instanceof DuplicateUserEmailError) {
    throw new HttpError(409, 'EMAIL_ALREADY_REGISTERED', 'Email is already registered');
  }
  if (error instanceof InvalidUserRoleError) {
    throw validationError('roles contains an unknown role');
  }
  if (error instanceof InvalidUserReferenceError) {
    throw validationError('User references are not valid');
  }

  throw error;
}
