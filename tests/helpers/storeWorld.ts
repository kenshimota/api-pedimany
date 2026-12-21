import { InMemoryServiceRepository } from './fakeServiceRepository';
import { InMemoryStoreManicuristDirectory } from './fakeStoreManicuristDirectory';
import { InMemoryStoreRepository } from './fakeStoreRepository';

export interface StoreTestWorld {
  storeRepository: InMemoryStoreRepository;
  serviceRepository: InMemoryServiceRepository;
  manicuristDirectory: InMemoryStoreManicuristDirectory;
}

/**
 * Builds an in-memory store test world with one active and one inactive store,
 * scoped services and manicurists.
 *
 * @returns Fake repositories and directory for store tests.
 */
export function createStoreWorld(): StoreTestWorld {
  const storeRepository = new InMemoryStoreRepository();
  const serviceRepository = new InMemoryServiceRepository();
  const manicuristDirectory = new InMemoryStoreManicuristDirectory();

  storeRepository.seedStore({
    id: 1,
    name: 'Sucursal Centro',
    address: 'Av. Central 100',
    phone: '5512345678',
  });
  storeRepository.seedStore({
    id: 2,
    name: 'Sucursal Norte',
    address: 'Calle Norte 200',
    phone: '5598765432',
    active: false,
  });
  serviceRepository.seedService({
    id: 1,
    storeId: 1,
    categoryId: 1,
    name: 'Manicura',
    priceCents: 10000,
    durationMinutes: 45,
  });
  serviceRepository.seedService({
    id: 2,
    storeId: 1,
    categoryId: 1,
    name: 'Manicura antigua',
    priceCents: 9000,
    durationMinutes: 40,
    active: false,
  });
  serviceRepository.seedService({
    id: 3,
    storeId: 2,
    categoryId: 1,
    name: 'Pedicura',
    priceCents: 20000,
    durationMinutes: 60,
  });
  manicuristDirectory.register(1, { id: 10, fullName: 'Ana Manicurista' });
  manicuristDirectory.register(2, { id: 20, fullName: 'Luz Manicurista' });

  return { storeRepository, serviceRepository, manicuristDirectory };
}
