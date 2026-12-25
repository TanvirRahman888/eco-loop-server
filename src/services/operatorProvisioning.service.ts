import {
  ObjectId,
  MongoServerError,
} from "mongodb";

import { auth } from "../lib/auth.js";

import { authDb } from "../config/authDb.js";

import {
  USER_ROLES,
  ACCOUNT_STATUS,
} from "../constants/roles.js";

import type {
  IAuthenticatedUser,
} from "../interfaces/auth.interface.js";

import type {
  ICreateOperatorInput,
} from "../interfaces/userManagement.interface.js";

import {
  UserManagementValidation,
} from "../validations/userManagement.validation.js";

import AppError from "../utils/AppError.js";

// =====================================
// Authentication User Document
// =====================================

interface IAuthUserDocument {
  _id: ObjectId | string;

  name: string;

  email: string;

  role: string;

  accountStatus: string;
}

// =====================================
// Provisioned Operator Response
// =====================================

interface IProvisionedOperator {
  userId: string;

  name: string;

  email: string;

  role: typeof USER_ROLES.OPERATOR;

  accountStatus: typeof ACCOUNT_STATUS.ACTIVE;
}

// =====================================
// Authentication User Collection
// =====================================

const users =
  authDb.collection<IAuthUserDocument>(
    "user"
  );

// =====================================
// Resolve Authentication Database IDs
// =====================================

const getDatabaseIds = (
  userId: string
): (ObjectId | string)[] => {
  if (ObjectId.isValid(userId)) {
    return [
      userId,
      new ObjectId(userId),
    ];
  }

  return [userId];
};

// =====================================
// Validate Current Administrator
// =====================================

const validateAdministrator = async (
  administrator: IAuthenticatedUser
): Promise<void> => {
  if (
    !administrator ||
    typeof administrator.userId !== "string" ||
    administrator.userId.trim() === ""
  ) {
    throw new AppError(
      401,
      "Authentication is required"
    );
  }

  if (
    administrator.role !== USER_ROLES.ADMIN ||
    administrator.accountStatus !==
      ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(
      403,
      "Administrator access is required"
    );
  }

  const documents = await users
    .find(
      {
        _id: {
          $in: getDatabaseIds(
            administrator.userId
          ),
        },
      },
      {
        projection: {
          _id: 1,
          role: 1,
          accountStatus: 1,
        },

        maxTimeMS: 10000,
      }
    )
    .limit(2)
    .toArray();

  if (
    documents.length !== 1 ||
    documents[0].role !== USER_ROLES.ADMIN ||
    documents[0].accountStatus !==
      ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(
      403,
      "Administrator access is required"
    );
  }
};

// =====================================
// Check Existing Email
// =====================================

const emailExists = async (
  email: string
): Promise<boolean> => {
  const existingUser = await users.findOne(
    { email },

    {
      projection: {
        _id: 1,
      },

      maxTimeMS: 10000,
    }
  );

  return existingUser !== null;
};

// =====================================
// Create Operator Account
// =====================================

const createOperator = async (
  administrator: IAuthenticatedUser,

  input: ICreateOperatorInput
): Promise<IProvisionedOperator> => {
  await validateAdministrator(
    administrator
  );

  const {
    name,
    email,
    password,
  } =
    UserManagementValidation
      .createOperatorSchema
      .parse(input);

  // Never promote an existing account.

  if (await emailExists(email)) {
    throw new AppError(
      409,
      "An account with this email already exists"
    );
  }

  // =====================================
  // Create Operator Through Better Auth
  // =====================================

  const result = await (async () => {
    try {
      return await auth.api.createUser({
        body: {
          name,

          email,

          password,

          role: USER_ROLES.OPERATOR,

          data: {
            accountStatus:
              ACCOUNT_STATUS.ACTIVE,
          },
        },
      });
    } catch (error: unknown) {
      // Handle concurrent duplicate email
      // creation without exposing raw errors.

      if (
        error instanceof MongoServerError &&
        error.code === 11000
      ) {
        throw new AppError(
          409,
          "An account with conflicting information already exists"
        );
      }

      if (await emailExists(email)) {
        throw new AppError(
          409,
          "An account with this email already exists"
        );
      }

      throw new AppError(
        500,
        "Operator account creation failed"
      );
    }
  })();

  // =====================================
  // Verify Persisted Operator Account
  // =====================================

  const documents = await users
    .find(
      {
        _id: {
          $in: getDatabaseIds(
            result.user.id
          ),
        },
      },
      {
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

  if (documents.length !== 1) {
    throw new AppError(
      500,
      "Created operator could not be verified"
    );
  }

  const operator = documents[0];

  if (
    operator.email !== email ||

    operator.role !== USER_ROLES.OPERATOR ||

    operator.accountStatus !==
      ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(
      500,
      "Created operator account is inconsistent"
    );
  }

  // =====================================
  // Return Safe Operator Information
  // =====================================

  return {
    userId: String(operator._id),

    name: operator.name,

    email: operator.email,

    role: USER_ROLES.OPERATOR,

    accountStatus: ACCOUNT_STATUS.ACTIVE,
  };
};

// =====================================
// Export Operator Provisioning Service
// =====================================

export const OperatorProvisioningService = {
  createOperator,
};