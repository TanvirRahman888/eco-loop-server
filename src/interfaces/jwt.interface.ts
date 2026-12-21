import type { JWTPayload } from "jose";

import type {
  UserRole,
  AccountStatus,
} from "../constants/roles.js";

export interface IJwtPayload extends JWTPayload {
  sub: string;

  userId: string;

  email: string;

  role: UserRole;

  accountStatus: AccountStatus;

  sessionId: string;

  iat: number;

  exp: number;

  iss: string;

  aud: string | string[];
}