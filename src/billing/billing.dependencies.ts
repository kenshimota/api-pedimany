import type { AppointmentRepository } from '../appointments/appointment.repository';
import type { ServiceRepository } from '../catalog/service.repository';
import type { ClientRepository } from '../clients/client.repository';
import type { PaymentMethodRepository } from './payment-method.repository';
import type { PaymentStatusRepository } from './payment-status.repository';
import type { RenderedServiceRepository } from './rendered-service.repository';
import type { Clock } from './billing.types';

export interface RenderedServiceServiceDependencies {
  repository: RenderedServiceRepository;
  statusRepository: PaymentStatusRepository;
  methodRepository: PaymentMethodRepository;
  clientRepository: ClientRepository;
  serviceRepository: ServiceRepository;
  appointmentRepository: AppointmentRepository;
  clock: Clock;
}

export interface RenderedServicePaymentServiceDependencies {
  repository: RenderedServiceRepository;
  statusRepository: PaymentStatusRepository;
  methodRepository: PaymentMethodRepository;
  clock: Clock;
}
