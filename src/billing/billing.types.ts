import type { ListRepositoryResult, Pagination } from '../catalog/catalog.types';

export const PAYMENT_STATUS_NAME = {
  unpaid: 'unpaid',
  partial: 'partial',
  paid: 'paid',
} as const;

export type PaymentStatusName = (typeof PAYMENT_STATUS_NAME)[keyof typeof PAYMENT_STATUS_NAME];

export interface PaymentStatusRecord {
  id: number;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentMethodRecord {
  id: number;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentRecord {
  id: number;
  renderedServiceId: number;
  amountCents: number;
  paymentMethodId: number;
  paymentMethod: string;
  paidAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface RenderedServiceRecord {
  id: number;
  storeId: number;
  appointmentId: number | null;
  clientId: number;
  serviceId: number;
  priceCents: number;
  paidAmountCents: number;
  paymentStatusId: number;
  paymentStatus: string;
  issuedAt: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RenderedServiceDetail extends RenderedServiceRecord {
  payments: PaymentRecord[];
}

export interface InitialPaymentData {
  amountCents: number;
  paymentMethodId: number;
  paidAt: Date;
}

export interface CreateRenderedServiceData {
  storeId: number;
  appointmentId: number | null;
  clientId: number;
  serviceId: number;
  priceCents: number;
  paidAmountCents: number;
  paymentStatusId: number;
  issuedAt: Date;
  notes: string | null;
  initialPayment?: InitialPaymentData;
}

export interface PaymentStatusIds {
  unpaid: number;
  partial: number;
  paid: number;
}

export interface RegisterPaymentData {
  amountCents: number;
  paymentMethodId: number;
  paidAt: Date;
  statusIds: PaymentStatusIds;
}

export interface RegisterPaymentResult {
  payment: PaymentRecord;
  renderedService: RenderedServiceDetail;
}

export interface RenderedServiceListFilter {
  storeId?: number;
  clientId?: number;
  appointmentId?: number;
  serviceId?: number;
  paymentStatusId?: number;
  issuedFrom?: Date;
  issuedTo?: Date;
  unpaid?: boolean;
  search?: string;
}

export interface RenderedServiceListScope {
  storeId?: number;
  clientIds?: readonly number[];
  unionScope?: boolean;
}

export interface RenderedServiceListQuery {
  filter: RenderedServiceListFilter;
  scope?: RenderedServiceListScope;
  limit: number;
  offset: number;
}

export type RenderedServiceListRepositoryResult = ListRepositoryResult<RenderedServiceRecord>;

export interface RenderedServiceListResult {
  data: RenderedServiceRecord[];
  pagination: Pagination;
}

export interface PaymentListQuery {
  renderedServiceId: number;
  limit: number;
  offset: number;
}

export type PaymentListRepositoryResult = ListRepositoryResult<PaymentRecord>;

export interface PaymentListResult {
  data: PaymentRecord[];
  pagination: Pagination;
}

export interface CreateRenderedServiceInput {
  storeId?: number;
  appointmentId?: number;
  clientId: number;
  serviceId: number;
  issuedAt?: Date;
  notes: string | null;
  paidAmountCents: number;
  paymentMethodId?: number;
}

export interface RegisterPaymentInput {
  amountCents: number;
  paymentMethodId: number;
  paidAt?: Date;
}

export interface ListRenderedServicesInput {
  storeId?: number;
  clientId?: number;
  appointmentId?: number;
  serviceId?: number;
  paymentStatusId?: number;
  status?: string;
  date?: Date;
  from?: Date;
  to?: Date;
  unpaid?: boolean;
  search?: string;
  page: number;
  pageSize: number;
}

export interface PaymentListInput {
  page: number;
  pageSize: number;
}

export type Clock = () => Date;
