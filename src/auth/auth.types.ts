import type { UserClientLinkView } from '../users/user.types';

export interface AuthProfile {
  id: number;
  fullName: string;
  email: string;
  active: boolean;
  roles: string[];
  storeId: number | null;
  store_id: number | null;
  userClients: UserClientLinkView[];
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  token: string;
  expiresAt: Date;
  user: AuthProfile;
}

export interface RegisterClientLinkInput {
  clientId: number;
  phone: string;
}

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  clientLinks: RegisterClientLinkInput[];
}

export interface LogoutResult {
  loggedOut: boolean;
}
