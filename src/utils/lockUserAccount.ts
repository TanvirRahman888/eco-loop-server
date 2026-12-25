import type {
  ClientSession,
} from "mongoose";

import {
  getDatabase,
} from "../config/db.js";

import {
  USER_ROLE_VALUES,
  ACCOUNT_STATUS,
  ACCOUNT_STATUS_VALUES,
} from "../constants/roles.js";

import type {
  UserRole,
  AccountStatus,
} from "../constants/roles.js";

import {
  getDatabaseIds,
} from "./getDatabaseIds.js";

import AppError from "./AppError.js";

// =====================================
// Authentication User Document
// =====================================

interface IAuthenticationUser {
  _id: ReturnType<
    typeof getDatabaseIds
  >[number];

  name: string;

  email: string;

  role: string;

  accountStatus: string;
}

// =====================================
// Account Lock Options
// =====================================

interface ILockUserAccountOptions {
  requiredRole?: UserRole;

  activeOnly?: boolean;
}

// =====================================
// Locked User Account
// =====================================

interface ILockedUserAccount {
  databaseId: IAuthenticationUser["_id"];

  userId: string;

  name: string;

  email: string;

  role: UserRole;

  accountStatus: AccountStatus;
}

// =====================================
// Acquire User Account Write Lock
// =====================================

export const lockUserAccount = async (
  userId: string,

  session: ClientSession,

  options: ILockUserAccountOptions = {}
): Promise<ILockedUserAccount> => {
  if (
    typeof userId !== "string" ||
    !userId.trim() ||
    userId.length > 128
  ) {
    throw new AppError(
      400,
      "Invalid user identifier"
    );
  }

  if (!session.inTransaction()) {
    throw new AppError(
      500,
      "Account locking requires a transaction"
    );
  }

  const users =
    getDatabase()
      .collection<IAuthenticationUser>("user");

  // =====================================
  // Resolve Account Using Indexed Lookup
  // =====================================

  const documents = await users
    .find(
      {
        _id: {
          $in: getDatabaseIds(userId),
        },
      },

      {
        session,

        projection: {
          _id: 1,

          name: 1,

          email: 1,

          role: 1,

          accountStatus: 1,
        },

        maxTimeMS: 10000,
      }
    )
    .limit(2)
    .toArray();

  if (documents.length === 0) {
    throw new AppError(
      404,
      "User account not found"
    );
  }

  if (documents.length !== 1) {
    throw new AppError(
      500,
      "Ambiguous user identifier"
    );
  }

  const user = documents[0];

  const role = USER_ROLE_VALUES.find(
    (value) => value === user.role
  );

  const accountStatus =
    ACCOUNT_STATUS_VALUES.find(
      (value) => value === user.accountStatus
    );

  if (!role || !accountStatus) {
    throw new AppError(
      500,
      "Invalid user account information"
    );
  }

  if (
    options.requiredRole !== undefined &&
    role !== options.requiredRole
  ) {
    throw new AppError(
      403,
      "Invalid user account role"
    );
  }

  if (
    options.activeOnly &&
    accountStatus !== ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(
      403,
      "User account is inactive"
    );
  }

  // =====================================
  // Force Account Write Conflict
  // =====================================

  const result = await users.updateOne(
    {
      _id: user._id,

      role,

      accountStatus,
    },

    {
      $inc: {
        accountRevision: 1,
      },
    },

    {
      session,
    }
  );

  if (result.modifiedCount !== 1) {
    throw new AppError(
      409,
      "User account changed. Please retry."
    );
  }

  // =====================================
  // Return Locked Account
  // =====================================

  return {
    databaseId: user._id,

    userId: String(user._id),

    name: user.name,

    email: user.email,

    role,

    accountStatus,
  };
};