import type { AuthenticatedActor } from '../auth/actor';
import type { ServiceRecord } from '../catalog/service.types';
import { HttpError } from '../errors/httpError';
import { isStoreAdmin } from './store.policy';
import type {
  PublicStoreDetail,
  PublicStoreRecord,
  StoreDetail,
  StoreDetailView,
  StoreManicuristSummary,
  StoreRecord,
  StoreView,
} from './store.types';

/**
 * Builds the store not-found error used to hide inactive stores from non-admins.
 *
 * @returns HTTP 404 store not found error.
 */
export function createStoreNotFoundError(): HttpError {
  return new HttpError(404, 'STORE_NOT_FOUND', 'Store not found');
}

/**
 * Projects a store record to the public fields exposed to non-admin actors.
 *
 * @param store - Persisted store record.
 * @returns Public store fields without internal audit metadata.
 */
export function toPublicStore(store: StoreRecord): PublicStoreRecord {
  return {
    id: store.id,
    name: store.name,
    address: store.address,
    phone: store.phone,
  };
}

/**
 * Returns the store representation allowed for the actor role.
 *
 * Admins receive the full record; other actors receive only public fields.
 *
 * @param actor - Authenticated actor.
 * @param store - Persisted store record.
 * @returns Store record or public projection.
 */
export function toStoreView(actor: AuthenticatedActor, store: StoreRecord): StoreView {
  return isStoreAdmin(actor) ? store : toPublicStore(store);
}

/**
 * Builds the store detail response including active manicurists and services.
 *
 * @param actor - Authenticated actor.
 * @param store - Persisted store record.
 * @param manicurists - Active manicurists assigned to the store.
 * @param services - Active services offered by the store.
 * @returns Store detail restricted to the actor role.
 */
export function toStoreDetailView(
  actor: AuthenticatedActor,
  store: StoreRecord,
  manicurists: StoreManicuristSummary[],
  services: ServiceRecord[],
): StoreDetailView {
  if (isStoreAdmin(actor)) {
    const detail: StoreDetail = { ...store, manicurists, services };
    return detail;
  }

  const detail: PublicStoreDetail = { ...toPublicStore(store), manicurists, services };
  return detail;
}
