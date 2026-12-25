import { getDatabase } from "../config/db.js";

import { USER_ROLES, ACCOUNT_STATUS } from "../constants/roles.js";

import {
  REQUEST_STATUS,
  REQUEST_STATUS_VALUES,
} from "../constants/statuses.js";

import { PAYMENT_ATTEMPT_STATUS } from "../constants/payment.js";

import type { IAuthenticatedUser } from "../interfaces/auth.interface.js";

import type { IUpdateAccountStatusInput } from "../interfaces/userManagement.interface.js";

import CollectionRequest from "../models/CollectionRequest.js";

import Payment from "../models/Payment.js";

import { UserManagementValidation } from "../validations/userManagement.validation.js";

import { withTransaction } from "../utils/withTransaction.js";

import { lockUserAccount } from "../utils/lockUserAccount.js";

import AppError from "../utils/AppError.js";

import { getDatabaseIds } from "../utils/getDatabaseIds.js";

// =====================================
// Outstanding Collection Request Statuses
// =====================================

const outstandingStatuses = REQUEST_STATUS_VALUES.filter(
  (status) =>
    status !== REQUEST_STATUS.COMPLETED &&
    status !== REQUEST_STATUS.REJECTED &&
    status !== REQUEST_STATUS.CANCELLED,
);

// =====================================
// Update User Account Status
// =====================================

const updateAccountStatus = async (
  administrator: IAuthenticatedUser,

  userId: string,

  input: IUpdateAccountStatusInput,
) => {
  if (!administrator?.userId) {
    throw new AppError(401, "Authentication is required");
  }

  if (
    administrator.role !== USER_ROLES.ADMIN ||
    administrator.accountStatus !== ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(403, "Administrator access is required");
  }

  const { accountStatus } =
    UserManagementValidation.updateAccountStatusSchema.parse(input);

  if (administrator.userId === userId) {
    throw new AppError(403, "You cannot modify your own account status");
  }

  return withTransaction(async (session) => {
    // Verify the administrator again.

    await lockUserAccount(
      administrator.userId,

      session,

      {
        requiredRole: USER_ROLES.ADMIN,

        activeOnly: true,
      },
    );

    // Acquire the target account lock.

    const target = await lockUserAccount(
      userId,

      session,
    );

    if (target.role === USER_ROLES.ADMIN) {
      throw new AppError(
        403,
        "Administrator account status cannot be modified",
      );
    }

    const database = getDatabase();

    const users = database.collection<{
      _id: ReturnType<typeof getDatabaseIds>[number];

      role: string;

      accountStatus: string;

      sessionGeneration?: number;

      updatedAt?: Date;
    }>("user");

    const sessions = database.collection("session");

    // =====================================
    // Deactivation Eligibility
    // =====================================

    if (accountStatus === ACCOUNT_STATUS.INACTIVE) {
      const ownershipFilter =
        target.role === USER_ROLES.CUSTOMER
          ? {
              customerId: target.userId,
            }
          : {
              operatorId: target.userId,
            };

      const outstandingRequest = await CollectionRequest.exists({
        ...ownershipFilter,

        status: {
          $in: outstandingStatuses,
        },
      })
        .session(session)
        .maxTimeMS(10000)
        .exec();

      if (outstandingRequest) {
        throw new AppError(
          409,

          target.role === USER_ROLES.CUSTOMER
            ? "Customer has outstanding collection requests"
            : "Operator has outstanding collection assignments",
        );
      }

      if (target.role === USER_ROLES.CUSTOMER) {
        const pendingPayment = await Payment.exists({
          customerId: target.userId,

          status: PAYMENT_ATTEMPT_STATUS.PENDING,
        })
          .session(session)
          .maxTimeMS(10000)
          .exec();

        if (pendingPayment) {
          throw new AppError(409, "Customer has pending payments");
        }
      }
    }

    // =====================================
    // Persist Account Status
    // =====================================

    const changed = target.accountStatus !== accountStatus;

    if (changed) {
      const result = await users.updateOne(
        {
          _id: target.databaseId,

          role: target.role,

          accountStatus: target.accountStatus,
        },

        {
          $set: {
            accountStatus,

            updatedAt: new Date(),
          },

          $inc: {
            sessionGeneration: 1,
          },
        },

        {
          session,
        },
      );

      if (result.modifiedCount !== 1) {
        throw new AppError(409, "Account status changed. Please retry.");
      }
    }

    // =====================================
    // Revoke Sessions
    // =====================================

    let revokedSessions = 0;

    if (accountStatus === ACCOUNT_STATUS.INACTIVE) {
      const result = await sessions.deleteMany(
        {
          userId: {
            $in: getDatabaseIds(target.userId),
          },
        },

        {
          session,
        },
      );

      revokedSessions = result.deletedCount;
    }

    // =====================================
    // Safe Response
    // =====================================

    return {
      userId: target.userId,

      name: target.name,

      email: target.email,

      role: target.role,

      previousAccountStatus: target.accountStatus,

      accountStatus,

      changed,

      revokedSessions,
    };
  });
};

// =====================================
// Export Account Status Service
// =====================================

export const AccountStatusService = {
  updateAccountStatus,
};
