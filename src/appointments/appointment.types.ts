export const APPOINTMENT_STATUS_NAME = {
  requested: 'requested',
  approved: 'approved',
  completed: 'completed',
  cancelled: 'cancelled',
  noShow: 'no_show',
} as const;

export type AppointmentStatusName =
  (typeof APPOINTMENT_STATUS_NAME)[keyof typeof APPOINTMENT_STATUS_NAME];

export interface AppointmentStatusRecord {
  id: number;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AppointmentRecord {
  id: number;
  storeId: number;
  clientId: number;
  serviceId: number;
  manicuristId: number;
  requestedByUserId: number;
  statusId: number;
  status: string;
  approvedAt: Date | null;
  approvedByUserId: number | null;
  startsAt: Date;
  endsAt: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAppointmentData {
  storeId: number;
  clientId: number;
  serviceId: number;
  manicuristId: number;
  requestedByUserId: number;
  statusId: number;
  approvedAt: Date | null;
  approvedByUserId: number | null;
  startsAt: Date;
  endsAt: Date;
  notes: string | null;
}

export interface UpdateAppointmentData {
  serviceId?: number;
  manicuristId?: number;
  statusId?: number;
  approvedAt?: Date | null;
  approvedByUserId?: number | null;
  startsAt?: Date;
  endsAt?: Date;
  notes?: string | null;
  expectedStatusId?: number;
}

export interface AppointmentListFilter {
  storeId?: number;
  clientId?: number;
  manicuristId?: number;
  statusId?: number;
  startsFrom?: Date;
  startsTo?: Date;
}

export interface AppointmentListScope {
  storeId?: number;
  clientIds?: readonly number[];
  unionScope?: boolean;
}

export interface AppointmentListQuery {
  filter: AppointmentListFilter;
  scope?: AppointmentListScope;
  limit: number;
  offset: number;
}

export interface AppointmentListRepositoryResult {
  rows: AppointmentRecord[];
  count: number;
}

export interface AppointmentPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AppointmentListResult {
  data: AppointmentRecord[];
  pagination: AppointmentPagination;
}

export interface CreateAppointmentInput {
  storeId?: number;
  clientId: number;
  serviceId: number;
  manicuristId: number;
  startsAt: Date;
  notes: string | null;
}

export interface UpdateAppointmentInput {
  serviceId?: number;
  manicuristId?: number;
  startsAt?: Date;
  notes?: string | null;
}

export interface ListAppointmentsInput {
  storeId?: number;
  clientId?: number;
  manicuristId?: number;
  status?: string;
  statusId?: number;
  date?: Date;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

export interface ChangeStatusInput {
  status?: string;
  statusId?: number;
}

export type Clock = () => Date;
