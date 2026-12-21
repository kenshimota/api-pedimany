import type { Express } from 'express';
import type { AuthenticatedActor } from '../../src/auth/actor';
import { buildActor } from './clientTestApp';
import { InMemoryAppointmentRepository } from './fakeAppointmentRepository';
import { InMemoryAppointmentStatusRepository } from './fakeAppointmentStatusRepository';
import { InMemoryClientRepository } from './fakeClientRepository';
import { InMemoryPaymentMethodRepository } from './fakePaymentMethodRepository';
import { InMemoryPaymentStatusRepository } from './fakePaymentStatusRepository';
import { InMemoryRenderedServiceRepository } from './fakeRenderedServiceRepository';
import { InMemoryServiceRepository } from './fakeServiceRepository';
import { createRenderedServiceTestApp } from './renderedServiceTestApp';

export const FIXED_NOW = new Date('2026-12-20T12:00:00.000Z');
export const PAST_ISSUED_AT = new Date('2026-12-19T10:00:00.000Z');

export interface RenderedServiceWorld {
  statusRepository: InMemoryPaymentStatusRepository;
  methodRepository: InMemoryPaymentMethodRepository;
  appointmentStatusRepository: InMemoryAppointmentStatusRepository;
  appointmentRepository: InMemoryAppointmentRepository;
  clientRepository: InMemoryClientRepository;
  serviceRepository: InMemoryServiceRepository;
  renderedServiceRepository: InMemoryRenderedServiceRepository;
  clock: () => Date;
  buildApp: (actor?: AuthenticatedActor | null) => Express;
}

/**
 * Seeds clients across both test stores, including an inactive client.
 *
 * @param repository - Fake client repository.
 */
function seedClients(repository: InMemoryClientRepository): void {
  repository.seedClient({ id: 1, storeId: 1, fullName: 'Ana', phone: '5511111111' });
  repository.seedClient({ id: 2, storeId: 2, fullName: 'Luz', phone: '5522222222' });
  repository.seedClient({ id: 3, storeId: 1, fullName: 'Eva', phone: '5533333333' });
  repository.seedClient({
    id: 4,
    storeId: 1,
    fullName: 'Inactiva',
    phone: '5544444444',
    active: false,
  });
}

/**
 * Seeds catalog services across both test stores, including an inactive service.
 *
 * @param repository - Fake service repository.
 */
function seedServices(repository: InMemoryServiceRepository): void {
  repository.seedService({
    id: 1,
    storeId: 1,
    categoryId: 1,
    name: 'Manicura',
    priceCents: 10000,
    durationMinutes: 45,
  });
  repository.seedService({
    id: 2,
    storeId: 2,
    categoryId: 1,
    name: 'Pedicura',
    priceCents: 20000,
    durationMinutes: 60,
  });
  repository.seedService({
    id: 3,
    storeId: 1,
    categoryId: 1,
    name: 'Inactivo',
    priceCents: 1000,
    durationMinutes: 30,
    active: false,
  });
}

/**
 * Seeds approved appointments across both test stores.
 *
 * @param repository - Fake appointment repository.
 */
function seedAppointments(repository: InMemoryAppointmentRepository): void {
  repository.seedAppointment({
    id: 1,
    storeId: 1,
    clientId: 1,
    serviceId: 1,
    manicuristId: 10,
    status: 'approved',
    startsAt: new Date('2026-12-21T15:00:00.000Z'),
    endsAt: new Date('2026-12-21T15:45:00.000Z'),
  });
  repository.seedAppointment({
    id: 2,
    storeId: 2,
    clientId: 2,
    serviceId: 2,
    manicuristId: 20,
    status: 'approved',
    startsAt: new Date('2026-12-21T15:00:00.000Z'),
    endsAt: new Date('2026-12-21T16:00:00.000Z'),
  });
  repository.seedAppointment({
    id: 3,
    storeId: 1,
    clientId: 3,
    serviceId: 1,
    manicuristId: 10,
    status: 'approved',
    startsAt: new Date('2026-12-21T17:00:00.000Z'),
    endsAt: new Date('2026-12-21T17:45:00.000Z'),
  });
}

/**
 * Builds a seeded billing test world with two stores and standard fakes.
 *
 * @returns Test world with repositories, clock and app factory.
 */
export function createRenderedServiceWorld(): RenderedServiceWorld {
  const statusRepository = new InMemoryPaymentStatusRepository();
  const methodRepository = new InMemoryPaymentMethodRepository();
  const appointmentStatusRepository = new InMemoryAppointmentStatusRepository();
  const appointmentRepository = new InMemoryAppointmentRepository(appointmentStatusRepository);
  const clientRepository = new InMemoryClientRepository();
  const serviceRepository = new InMemoryServiceRepository();
  const renderedServiceRepository = new InMemoryRenderedServiceRepository(
    statusRepository,
    methodRepository,
  );
  const clock = (): Date => new Date(FIXED_NOW.getTime());

  seedClients(clientRepository);
  seedServices(serviceRepository);
  seedAppointments(appointmentRepository);

  return {
    statusRepository,
    methodRepository,
    appointmentStatusRepository,
    appointmentRepository,
    clientRepository,
    serviceRepository,
    renderedServiceRepository,
    clock,
    buildApp: (actor = buildActor()) =>
      createRenderedServiceTestApp({
        repository: renderedServiceRepository,
        statusRepository,
        methodRepository,
        clientRepository,
        serviceRepository,
        appointmentRepository,
        clock,
        actor,
      }),
  };
}
