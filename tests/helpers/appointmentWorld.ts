import type { Express } from 'express';
import type { AuthenticatedActor } from '../../src/auth/actor';
import { createAppointmentTestApp } from './appointmentTestApp';
import { buildActor } from './clientTestApp';
import { InMemoryAppointmentRepository } from './fakeAppointmentRepository';
import { InMemoryAppointmentStatusRepository } from './fakeAppointmentStatusRepository';
import { InMemoryClientRepository } from './fakeClientRepository';
import { InMemoryManicuristDirectory } from './fakeManicuristDirectory';
import { InMemoryServiceRepository } from './fakeServiceRepository';
import { InMemoryStoreRepository } from './fakeStoreRepository';

export const FIXED_NOW = new Date('2026-12-20T12:00:00.000Z');
export const FUTURE_START = new Date('2026-12-21T15:00:00.000Z');

export interface AppointmentWorld {
  statusRepository: InMemoryAppointmentStatusRepository;
  appointmentRepository: InMemoryAppointmentRepository;
  clientRepository: InMemoryClientRepository;
  serviceRepository: InMemoryServiceRepository;
  storeRepository: InMemoryStoreRepository;
  directory: InMemoryManicuristDirectory;
  clock: () => Date;
  buildApp: (actor?: AuthenticatedActor | null) => Express;
}

/**
 * Builds a seeded appointment test world with two stores and standard fakes.
 *
 * @returns Test world with repositories, directory, clock and app factory.
 */
export function createAppointmentWorld(): AppointmentWorld {
  const statusRepository = new InMemoryAppointmentStatusRepository();
  const appointmentRepository = new InMemoryAppointmentRepository(statusRepository);
  const clientRepository = new InMemoryClientRepository();
  const serviceRepository = new InMemoryServiceRepository();
  const storeRepository = new InMemoryStoreRepository();
  const directory = new InMemoryManicuristDirectory();
  const clock = (): Date => new Date(FIXED_NOW.getTime());

  storeRepository.seedStore({ id: 1, name: 'Tienda Uno' });
  storeRepository.seedStore({ id: 2, name: 'Tienda Dos' });
  clientRepository.seedClient({
    id: 1,
    storeId: 1,
    fullName: 'Ana',
    phone: '5511111111',
  });
  clientRepository.seedClient({
    id: 2,
    storeId: 2,
    fullName: 'Luz',
    phone: '5522222222',
  });
  clientRepository.seedClient({
    id: 3,
    storeId: 1,
    fullName: 'Eva',
    phone: '5533333333',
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
    storeId: 2,
    categoryId: 1,
    name: 'Pedicura',
    priceCents: 20000,
    durationMinutes: 60,
  });
  serviceRepository.seedService({
    id: 3,
    storeId: 1,
    categoryId: 1,
    name: 'Inactivo',
    priceCents: 1000,
    durationMinutes: 30,
    active: false,
  });
  directory.register(10, 1);
  directory.register(11, 1);
  directory.register(20, 2);

  return {
    statusRepository,
    appointmentRepository,
    clientRepository,
    serviceRepository,
    storeRepository,
    directory,
    clock,
    buildApp: (actor = buildActor()) =>
      createAppointmentTestApp({
        repository: appointmentRepository,
        statusRepository,
        clientRepository,
        serviceRepository,
        storeRepository,
        manicuristDirectory: directory,
        clock,
        actor,
      }),
  };
}
