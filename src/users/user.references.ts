import { validationError } from '../catalog/catalog.validation';
import type { ClientRepository } from '../clients/client.repository';
import { HttpError } from '../errors/httpError';
import type { StoreRepository } from '../stores/store.repository';
import {
  assertAssignableRoles,
  assertClientLinksAllowed,
  resolveUserStoreAssignment,
} from './user.policy';
import type { UserRepository } from './user.repository';
import type { CreateUserInput } from './user.types';

export interface UserReferenceDependencies {
  storeRepository: StoreRepository;
  clientRepository: ClientRepository;
  userRepository: UserRepository;
}

/**
 * Ensures a referenced store exists.
 *
 * @param storeId - Store identifier.
 * @param dependencies - Store repository dependency.
 * @throws HttpError 400 when the store does not exist.
 */
export async function assertUserStoreExists(
  storeId: number,
  dependencies: Pick<UserReferenceDependencies, 'storeRepository'>,
): Promise<void> {
  const store = await dependencies.storeRepository.findById(storeId);

  if (!store) {
    throw new HttpError(400, 'INVALID_STORE', 'storeId does not exist');
  }
}

/**
 * Validates that linked clients exist, are active, belong to unique stores and
 * are not actively linked to another user.
 *
 * @param clientIds - Client identifiers to link.
 * @param dependencies - Client and user repository dependencies.
 * @param excludeUserId - Optional user identifier excluded from link conflicts.
 * @throws HttpError 400 when any client link is invalid.
 */
export async function validateUserClientLinks(
  clientIds: readonly number[],
  dependencies: Pick<UserReferenceDependencies, 'clientRepository' | 'userRepository'>,
  excludeUserId?: number,
): Promise<void> {
  const storeIds = new Set<number>();

  for (const clientId of clientIds) {
    const client = await dependencies.clientRepository.findById(clientId);

    if (!client || !client.active) {
      throw new HttpError(400, 'INVALID_CLIENT', 'clientIds contains an invalid client');
    }
    if (storeIds.has(client.storeId)) {
      throw validationError('clientIds must contain at most one client per store');
    }

    storeIds.add(client.storeId);
  }

  const conflicts = await dependencies.userRepository.findActiveClientLinkConflicts(
    clientIds,
    excludeUserId,
  );

  if (conflicts.length > 0) {
    throw validationError('clientIds contains a client already linked to another active user');
  }
}

/**
 * Validates role/store/client link assignment for a new user.
 *
 * @param input - Validated user creation input.
 * @param dependencies - Store and client repositories.
 * @returns Resolved store identifier.
 */
export async function validateUserAssignment(
  input: CreateUserInput,
  dependencies: UserReferenceDependencies,
): Promise<number | null> {
  assertAssignableRoles(input.roles);
  const storeId = resolveUserStoreAssignment(input.roles, input.storeId);

  if (storeId !== null) {
    await assertUserStoreExists(storeId, dependencies);
  }

  assertClientLinksAllowed(input.roles, input.clientIds);
  await validateUserClientLinks(input.clientIds, dependencies);
  return storeId;
}
