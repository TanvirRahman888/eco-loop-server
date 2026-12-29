import { ObjectId } from "mongodb";

import { authDb } from "../config/authDb.js";

import {
  USER_ROLES,
  USER_ROLE_VALUES,
  ACCOUNT_STATUS,
  ACCOUNT_STATUS_VALUES,
} from "../constants/roles.js";

import type {
  UserRole,
  AccountStatus,
} from "../constants/roles.js";

import AppError from "../utils/AppError.js";

// =====================================
// Authentication User Document
// =====================================


interface IAuthUserDocument {
  _id: ObjectId | string;

  name: string;

  email: string;

  image?: string | null;

  phone?: string | null;

  phoneNumber?: string | null;

  role: string;

  accountStatus: string;
}


// =====================================
// Safe User Lookup Result
// =====================================

export interface IUserLookupResult {
  userId: string;

  name: string;

  email: string;

  image: string | null;

  phone: string;

  role: UserRole;

  accountStatus: AccountStatus;
}

// =====================================
// Authentication User Collection
// =====================================

const users =
  authDb.collection<IAuthUserDocument>(
    "user"
  );

// =====================================
// Convert Authentication User ID
// =====================================

const getDatabaseIds = (
  id: string
): (ObjectId | string)[] => {
  if (ObjectId.isValid(id)) {
    return [
      id,
      new ObjectId(id),
    ];
  }

  return [id];
};

// =====================================
// Validate User Role
// =====================================

const isValidRole = (
  role: unknown
): role is UserRole => {
  return USER_ROLE_VALUES.some(
    (value) => value === role
  );
};

// =====================================
// Validate Account Status
// =====================================

const isValidAccountStatus = (
  status: unknown
): status is AccountStatus => {
  return ACCOUNT_STATUS_VALUES.some(
    (value) => value === status
  );
};


// =====================================
// Resolve Optional Phone Number
// =====================================

const getUserPhone = (
  user: IAuthUserDocument,
): string => {
  // The canonical phone field takes
  // precedence over legacy phoneNumber.

  if (typeof user.phone === "string") {
    return user.phone.trim();
  }

  if (user.phone === null) {
    return "";
  }

  if (
    typeof user.phoneNumber === "string"
  ) {
    return user.phoneNumber.trim();
  }

  return "";
};

// =====================================
// Resolve Optional Profile Image
// =====================================

const getUserImage = (
  user: IAuthUserDocument,
): string | null => {
  if (
    typeof user.image !== "string" ||
    !user.image.trim()
  ) {
    return null;
  }

  try {
    const url = new URL(
      user.image.trim(),
    );

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.href;

  } catch {
    return null;
  }
};


// =====================================
// Find User By ID
// =====================================

const findUserById = async (
  userId: string
): Promise<IUserLookupResult | null> => {
  const user = await users.findOne(
    {
      _id: {
        $in: getDatabaseIds(userId),
      },
    },
    {
      projection: {
  _id: 1,

  name: 1,

  email: 1,

  image: 1,

  phone: 1,

  phoneNumber: 1,

  role: 1,

  accountStatus: 1,
},
    }
  );

  if (!user) {
    return null;
  }

  if (
    !isValidRole(user.role) ||
    !isValidAccountStatus(
      user.accountStatus
    )
  ) {
    throw new AppError(
      500,
      "User account contains invalid role or status information"
    );
  }

  return {
  userId: String(user._id),

  name: user.name,

  email: user.email,

  image: getUserImage(user),

  phone: getUserPhone(user),

  role: user.role,

  accountStatus: user.accountStatus,
};
};

// =====================================
// Get Active Operator By ID
// =====================================

const getActiveOperatorById = async (
  operatorId: string
): Promise<IUserLookupResult> => {
  const operator =
    await findUserById(operatorId);

  if (!operator) {
    throw new AppError(
      404,
      "Operator not found"
    );
  }

  if (
    operator.role !==
    USER_ROLES.OPERATOR
  ) {
    throw new AppError(
      400,
      "Selected user is not an operator"
    );
  }

  if (
    operator.accountStatus !==
    ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(
      400,
      "Selected operator is inactive"
    );
  }

  return operator;
};

// =====================================
// Get Active Administrator IDs
// =====================================

const getActiveAdminIds =
  async (): Promise<string[]> => {
    const admins = await users
      .find(
        {
          role: USER_ROLES.ADMIN,

          accountStatus:
            ACCOUNT_STATUS.ACTIVE,
        },
        {
          projection: {
            _id: 1,
          },
        }
      )
      .toArray();

    return admins.map(
      (admin) => String(admin._id)
    );
  };

// =====================================
// Export User Lookup Service
// =====================================

export const UserLookupService = {
  findUserById,

  getActiveOperatorById,

  getActiveAdminIds,
};