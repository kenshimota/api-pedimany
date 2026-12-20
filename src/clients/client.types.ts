export interface ClientRecord {
  id: number;
  storeId: number;
  fullName: string;
  phone: string;
  email: string | null;
  notes: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ClientUserLink {
  id: number;
  userId: number;
}

export interface ClientDetail extends ClientRecord {
  userLinks: ClientUserLink[];
}

export interface CreateClientData {
  storeId: number;
  fullName: string;
  phone: string;
  email: string | null;
  notes: string | null;
}

export interface UpdateClientData {
  fullName?: string;
  phone?: string;
  email?: string | null;
  notes?: string | null;
}

export interface CreateClientInput {
  storeId?: number;
  fullName: string;
  phone: string;
  email: string | null;
  notes: string | null;
}

export interface UpdateClientInput {
  fullName?: string;
  phone?: string;
  email?: string | null;
  notes?: string | null;
}

export interface ListClientsInput {
  storeId?: number;
  search?: string;
  active?: boolean;
  page: number;
  pageSize: number;
}

export interface ClientListQuery {
  storeId?: number;
  search?: string;
  active?: boolean;
  ids?: readonly number[];
  unionScope?: boolean;
  limit: number;
  offset: number;
}

export interface ClientListRepositoryResult {
  rows: ClientRecord[];
  count: number;
}

export interface ClientPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ClientListResult {
  data: ClientRecord[];
  pagination: ClientPagination;
}
