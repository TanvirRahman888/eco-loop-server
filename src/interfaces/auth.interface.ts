import type {
  UserRole,
  AccountStatus,
} from "../constants/roles.js";

export interface IAuthenticatedUser {
  userId: string;

  email: string;

  name: string;

  role: UserRole;

  accountStatus: AccountStatus;

  sessionId: string;
}