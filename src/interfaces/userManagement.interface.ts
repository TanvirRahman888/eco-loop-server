
import type {
  UserRole,
  AccountStatus,
} from "../constants/roles.js";

// =====================================
// Safe Administrator User Response
// =====================================

export interface IManagedUser {
  userId: string;

  name: string;

  email: string;

  phone: string;

  image: string | null;

  emailVerified: boolean;

  role: UserRole;

  accountStatus: AccountStatus;

  createdAt: Date;

  updatedAt: Date;
}

// =====================================
// User List Pagination
// =====================================

export interface IUserManagementPagination {
  page: number;

  limit: number;

  total: number;

  totalPages: number;
}

// =====================================
// User List Response
// =====================================

export interface IUserManagementListResponse {
  users: IManagedUser[];

  pagination: IUserManagementPagination;
}

// =====================================
// Operator Creation Input
// =====================================

export interface ICreateOperatorInput {
  name: string;

  email: string;

  password: string;
}

// =====================================
// Account Status Update Input
// =====================================

export interface IUpdateAccountStatusInput {
  accountStatus: AccountStatus;
}
