import { ObjectId } from "mongodb";

import { authDb } from "../config/authDb.js";

import { ACCOUNT_STATUS, USER_ROLE_VALUES } from "../constants/roles.js";

import type { UserRole } from "../constants/roles.js";

import type { IJwtPayload } from "../interfaces/jwt.interface.js";

import type { IAuthenticatedUser } from "../interfaces/auth.interface.js";

import AppError from "../utils/AppError.js";

import { normalizeSessionGeneration } from "../utils/sessionGeneration.js";

// =====================================
// Database Document Interfaces
// =====================================

interface IAuthSessionDocument {
  _id: ObjectId | string;

  userId: ObjectId | string;

  expiresAt: Date;

  sessionGeneration?: number;
}

interface IAuthUserDocument {
  _id: ObjectId | string;

  name: string;

  email: string;

  role: string;

  accountStatus: string;

  sessionGeneration?: number;
}

// =====================================
// Convert Authentication ID
// =====================================

const getDatabaseIds = (id: string): (ObjectId | string)[] => {
  if (ObjectId.isValid(id)) {
    return [id, new ObjectId(id)];
  }

  return [id];
};

// =====================================
// Validate User Role
// =====================================

const isValidRole = (role: unknown): role is UserRole => {
  return USER_ROLE_VALUES.some((value) => value === role);
};

// =====================================
// Validate Authenticated User
// =====================================

const validateAuthenticatedUser = async (
  payload: IJwtPayload,
): Promise<IAuthenticatedUser> => {
  const sessions = authDb.collection<IAuthSessionDocument>("session");

  const users = authDb.collection<IAuthUserDocument>("user");

  // Find the session associated with the JWT
  const session = await sessions.findOne({
    _id: {
      $in: getDatabaseIds(payload.sessionId),
    },
  });

  // Check whether the session exists
  if (!session) {
    throw new AppError(401, "Session is invalid or has been revoked");
  }

  // Verify session ownership
  if (String(session.userId) !== payload.userId) {
    throw new AppError(401, "Invalid session ownership");
  }

  // Check session expiration
  if (
    !(session.expiresAt instanceof Date) ||
    !Number.isFinite(session.expiresAt.getTime()) ||
    session.expiresAt.getTime() <= Date.now()
  ) {
    throw new AppError(401, "Session has expired");
  }

  // Retrieve current user information
  const user = await users.findOne({
    _id: {
      $in: getDatabaseIds(payload.userId),
    },
  });

  // Check whether the user exists
  if (!user) {
    throw new AppError(401, "User no longer exists");
  }

  // Check account status
  if (user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
    throw new AppError(403, "Your account is inactive");
  }

  // Check current user role
  if (!isValidRole(user.role)) {
    throw new AppError(403, "Invalid user role");
  }

  // =====================================
// Verify Session Generation
// =====================================

const accountGeneration =
  normalizeSessionGeneration(
    user.sessionGeneration
  );

const sessionGeneration =
  normalizeSessionGeneration(
    session.sessionGeneration
  );

if (
  accountGeneration === null ||
  sessionGeneration === null ||
  accountGeneration !== sessionGeneration
) {
  throw new AppError(
    401,
    "Session has been revoked. Please sign in again."
  );
}

  // Return current authenticated user
  return {
    userId: String(user._id),

    email: user.email,

    name: user.name,

    role: user.role,

    accountStatus: ACCOUNT_STATUS.ACTIVE,

    sessionId: String(session._id),
  };
};

// =====================================
// Export Authentication Service
// =====================================

export const AuthService = {
  validateAuthenticatedUser,
};
