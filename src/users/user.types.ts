export interface UserRecord {
  id: number;
  storeId: number | null;
  fullName: string;
  email: string;
  passwordHash: string;
  active: boolean;
  roles: string[];
  clientIds: number[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserView {
  id: number;
  storeId: number | null;
  fullName: string;
  email: string;
  active: boolean;
  roles: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserClientLinkView {
  id: number;
  clientId: number;
  storeId: number;
}

export interface UserDetailView extends UserView {
  userClients: UserClientLinkView[];
}

export interface LinkedClientRecord {
  id: number;
  clientId: number;
  storeId: number;
  fullName: string;
  email: string | null;
  phone: string;
  active: boolean;
}

export interface CreateUserData {
  storeId: number | null;
  fullName: string;
  email: string;
  passwordHash: string;
  roles: string[];
  clientIds: number[];
}

export interface UpdateUserData {
  storeId?: number | null;
  fullName?: string;
  email?: string;
  passwordHash?: string;
  roles?: string[];
  clientIds?: number[];
}

export interface CreateUserInput {
  storeId: number | null;
  fullName: string;
  email: string;
  password: string;
  roles: string[];
  clientIds: number[];
}

export interface UpdateUserInput {
  storeId?: number | null;
  fullName?: string;
  email?: string;
  password?: string;
  roles?: string[];
  clientIds?: number[];
}

export interface ListUsersInput {
  search?: string;
  role?: string;
  storeId?: number;
  active?: boolean;
  page: number;
  pageSize: number;
}

export interface UserListQuery {
  search?: string;
  role?: string;
  storeId?: number;
  active?: boolean;
  excludeSuperAdmin?: boolean;
  limit: number;
  offset: number;
}

export interface UserListRepositoryResult {
  rows: UserRecord[];
  count: number;
}

export interface UserListResult {
  data: UserView[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
