import { ObjectId } from "mongodb";

import type { Filter } from "mongodb";

import { authDb } from "../config/authDb.js";

import {
  USER_ROLES,
  USER_ROLE_VALUES,
  ACCOUNT_STATUS,
  ACCOUNT_STATUS_VALUES,
} from "../constants/roles.js";

import type { IAuthenticatedUser } from "../interfaces/auth.interface.js";

import type {
  IManagedUser,
  IUserManagementListResponse,
} from "../interfaces/userManagement.interface.js";

import type {
  ListUsersQuery,
  ListOperatorsQuery,
} from "../validations/userManagement.validation.js";

import AppError from "../utils/AppError.js";

import {
  OperatorProvisioningService,
} from "./operatorProvisioning.service.js";

import {
  AccountStatusService,
} from "./accountStatus.service.js";

// =====================================
// Authentication User Document
// =====================================

interface IAuthUserDocument {
  _id: ObjectId | string;

  name: string;

  email: string;

  phone?: string | null;

  phoneNumber?: string | null;

  image?: string | null;

  emailVerified?: boolean;

  role: string;

  accountStatus: string;

  createdAt: Date;

  updatedAt: Date;
}

// =====================================
// Authentication User Collection
// =====================================

const users = authDb.collection<IAuthUserDocument>("user");

// =====================================
// Safe Database Projection
// =====================================

const USER_PROJECTION = {
  _id: 1,

  name: 1,

  email: 1,

  phone: 1,

  phoneNumber: 1,

  image: 1,

  emailVerified: 1,

  role: 1,

  accountStatus: 1,

  createdAt: 1,

  updatedAt: 1,
} as const;

// =====================================
// Validate Administrator Access
// =====================================

const validateAdminAccess = (admin: IAuthenticatedUser): void => {
  if (
    !admin ||
    typeof admin.userId !== "string" ||
    admin.userId.trim() === ""
  ) {
    throw new AppError(401, "Authentication is required");
  }

  if (
    admin.role !== USER_ROLES.ADMIN ||
    admin.accountStatus !== ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(403, "Administrator access is required");
  }
};

// =====================================
// Escape Search Expression
// =====================================

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// =====================================
// Resolve Authentication Database IDs
// =====================================

const getDatabaseIds = (userId: string): (ObjectId | string)[] => {
  if (
    typeof userId !== "string" ||
    userId.length < 1 ||
    userId.length > 128 ||
    !/^[A-Za-z0-9_-]+$/.test(userId)
  ) {
    throw new AppError(400, "Invalid user identifier");
  }

  if (ObjectId.isValid(userId)) {
    return [userId, new ObjectId(userId)];
  }

  return [userId];
};

// =====================================
// Build Safe User Response
// =====================================

const mapManagedUser = (user: IAuthUserDocument): IManagedUser => {
  const role = USER_ROLE_VALUES.find((value) => value === user.role);

  const accountStatus = ACCOUNT_STATUS_VALUES.find(
    (value) => value === user.accountStatus,
  );

  if (!role || !accountStatus) {
    throw new AppError(500, "Invalid user account information");
  }

  const phoneNumber =
    typeof user.phoneNumber === "string" ? user.phoneNumber.trim() : "";

  const phone = typeof user.phone === "string" ? user.phone.trim() : "";

  return {
    userId: String(user._id),

    name: user.name,

    email: user.email,

    phone: phoneNumber || phone,

    image: typeof user.image === "string" ? user.image : null,

    emailVerified: user.emailVerified === true,

    role,

    accountStatus,

    createdAt: user.createdAt,

    updatedAt: user.updatedAt,
  };
};

// =====================================
// Build User Search Filter
// =====================================

const buildUserFilter = (query: ListUsersQuery): Filter<IAuthUserDocument> => {
  const filter: Filter<IAuthUserDocument> = {};

  if (query.role !== undefined) {
    filter.role = query.role;
  }

  if (query.accountStatus !== undefined) {
    filter.accountStatus = query.accountStatus;
  }

  if (query.search !== undefined) {
    const search = new RegExp(escapeRegex(query.search), "i");

    filter.$or = [{ name: search }, { email: search }];
  }

  return filter;
};

// =====================================
// List Users
// =====================================

const listUsers = async (
  admin: IAuthenticatedUser,

  query: ListUsersQuery,
): Promise<IUserManagementListResponse> => {
  validateAdminAccess(admin);

  const { page, limit, sortOrder } = query;

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 10000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new AppError(400, "Invalid pagination parameters");
  }

  const filter = buildUserFilter(query);

  const skip = (page - 1) * limit;

  const direction: 1 | -1 = sortOrder === "asc" ? 1 : -1;

  const [documents, total] = await Promise.all([
    users
      .find(filter, {
        projection: USER_PROJECTION,

        maxTimeMS: 10000,
      })
      .sort({
        createdAt: direction,

        _id: direction,
      })
      .skip(skip)
      .limit(limit)
      .toArray(),

    users.countDocuments(filter, {
      maxTimeMS: 10000,
    }),
  ]);

  return {
    users: documents.map(mapManagedUser),

    pagination: {
      page,

      limit,

      total,

      totalPages: Math.ceil(total / limit),
    },
  };
};

// =====================================
// Get User Details By ID
// =====================================

const getUserById = async (
  admin: IAuthenticatedUser,

  userId: string,
): Promise<IManagedUser> => {
  validateAdminAccess(admin);

  const documents = await users
    .find(
      {
        _id: {
          $in: getDatabaseIds(userId),
        },
      },
      {
        projection: USER_PROJECTION,

        maxTimeMS: 10000,
      },
    )
    .limit(2)
    .toArray();

  if (documents.length === 0) {
    throw new AppError(404, "User not found");
  }

  if (documents.length > 1) {
    throw new AppError(500, "Ambiguous user identifier");
  }

  return mapManagedUser(documents[0]);
};

// =====================================
// List Active Operators
// =====================================

const listActiveOperators = async (
  admin: IAuthenticatedUser,

  query: ListOperatorsQuery,
): Promise<IUserManagementListResponse> => {
  validateAdminAccess(admin);

  return listUsers(
    admin,

    {
      ...query,

      role: USER_ROLES.OPERATOR,

      accountStatus: ACCOUNT_STATUS.ACTIVE,
    },
  );
};

// =====================================
// Export User Management Service
// =====================================

export const UserManagementService = {
  listUsers,

  getUserById,

  listActiveOperators,

  createOperator:
    OperatorProvisioningService.createOperator,

  updateAccountStatus:
    AccountStatusService.updateAccountStatus,
};