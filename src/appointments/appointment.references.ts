import type { ClientRepository } from '../clients/client.repository';
import type { ClientRecord } from '../clients/client.types';
import { HttpError } from '../errors/httpError';
import type { ServiceRepository } from '../catalog/service.repository';
import type { ServiceRecord } from '../catalog/service.types';
import type { StoreRepository } from '../stores/store.repository';
import type { ManicuristDirectory } from './manicurist.directory';

/**
 * Builds an invalid client reference error.
 *
 * @param message - Safe explanation.
 * @returns HTTP 400 validation error.
 */
function invalidClientError(message: string): HttpError {
  return new HttpError(400, 'INVALID_CLIENT', message);
}

/**
 * Builds an invalid service reference error.
 *
 * @param message - Safe explanation.
 * @returns HTTP 400 validation error.
 */
function invalidServiceError(message: string): HttpError {
  return new HttpError(400, 'INVALID_SERVICE', message);
}

/**
 * Builds an invalid manicurist reference error.
 *
 * @returns HTTP 400 validation error.
 */
function invalidManicuristError(): HttpError {
  return new HttpError(
    400,
    'INVALID_MANICURIST',
    'manicuristId must be an active manicurist of storeId',
  );
}

/**
 * Ensures a store exists and is active before scheduling a new appointment.
 *
 * Inactive stores are not offered for new appointments.
 *
 * @param repository - Store repository.
 * @param storeId - Appointment store identifier.
 * @throws HttpError 400 when the store does not exist or is inactive.
 */
export async function assertStoreIsActive(
  repository: StoreRepository,
  storeId: number,
): Promise<void> {
  const store = await repository.findById(storeId);

  if (!store || !store.active) {
    throw new HttpError(400, 'INVALID_STORE', 'storeId does not exist or is not active');
  }
}

/**
 * Loads and validates a client belongs to a store.
 *
 * @param repository - Client repository.
 * @param clientId - Candidate client identifier.
 * @param storeId - Appointment store identifier.
 * @param requireActive - Whether inactive clients must be rejected.
 * @returns Client record.
 */
export async function loadClientForStore(
  repository: ClientRepository,
  clientId: number,
  storeId: number,
  requireActive = true,
): Promise<ClientRecord> {
  const client = await repository.findById(clientId);

  if (!client || client.storeId !== storeId) {
    throw invalidClientError('clientId does not belong to storeId');
  }

  if (requireActive && !client.active) {
    throw invalidClientError('clientId is not active');
  }

  return client;
}

/**
 * Loads and validates a service belongs to a store.
 *
 * @param repository - Service repository.
 * @param serviceId - Candidate service identifier.
 * @param storeId - Appointment store identifier.
 * @param requireActive - Whether inactive services must be rejected.
 * @returns Service record.
 */
export async function loadServiceForStore(
  repository: ServiceRepository,
  serviceId: number,
  storeId: number,
  requireActive: boolean,
): Promise<ServiceRecord> {
  const service = await repository.findById(serviceId);

  if (!service || service.storeId !== storeId) {
    throw invalidServiceError('serviceId does not belong to storeId');
  }

  if (requireActive && !service.active) {
    throw invalidServiceError('serviceId is not active');
  }

  return service;
}

/**
 * Validates a manicurist belongs to the store through the directory port.
 *
 * @param directory - Manicurist directory port.
 * @param manicuristId - Candidate manicurist user identifier.
 * @param storeId - Appointment store identifier.
 */
export async function assertManicuristInStore(
  directory: ManicuristDirectory,
  manicuristId: number,
  storeId: number,
): Promise<void> {
  const isValid = await directory.isManicuristInStore(manicuristId, storeId);

  if (!isValid) {
    throw invalidManicuristError();
  }
}
