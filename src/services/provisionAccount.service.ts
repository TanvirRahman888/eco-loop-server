import { ObjectId } from "mongodb";

import { auth } from "../lib/auth.js";

import { authDb } from "../config/authDb.js";

import {
  USER_ROLES,
  ACCOUNT_STATUS,
} from "../constants/roles.js";

type PrivilegedRole =
  | typeof USER_ROLES.ADMIN
  | typeof USER_ROLES.OPERATOR;

interface IProvisionAccount {
  name: string;
  email: string;
  password: string;
  role: PrivilegedRole;
}

interface IProvisionedAccount {
  userId: string;
  name: string;
  email: string;
  role: PrivilegedRole;
  created: boolean;
}

interface IAuthUserDocument {
  _id: ObjectId | string;
  name: string;
  email: string;
  role: string;
  accountStatus: string;
}

const provisionAccount = async (
  input: IProvisionAccount
): Promise<IProvisionedAccount> => {
  const name = input.name.trim();

  const email = input.email.trim().toLowerCase();

  const { password, role } = input;

  if (!name || !email) {
    throw new Error("Name and email are required");
  }

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error("Invalid email address");
  }

  if (password.length < 16 || password.length > 128) {
    throw new Error(
      "Password must contain 16 to 128 characters"
    );
  }

  if (
    role !== USER_ROLES.ADMIN &&
    role !== USER_ROLES.OPERATOR
  ) {
    throw new Error("Invalid privileged account role");
  }

  const users =
    authDb.collection<IAuthUserDocument>("user");

  const sessions = authDb.collection("session");

  // Check whether the email already exists
  const existingUser = await users.findOne({
    email,
  });

  if (existingUser) {
    if (existingUser.role !== role) {
      throw new Error(
        "Email already belongs to an account with a different role. Automatic promotion is not allowed."
      );
    }

    if (
      existingUser.accountStatus !==
      ACCOUNT_STATUS.ACTIVE
    ) {
      throw new Error(
        "Existing account is inactive. Automatic reactivation is not allowed."
      );
    }

    return {
      userId: String(existingUser._id),
      name: existingUser.name,
      email: existingUser.email,
      role,
      created: false,
    };
  }

  // Create account through Better Auth.
  // Better Auth handles password hashing.
  const result = await auth.api.signUpEmail({
    body: {
      name,
      email,
      password,
    },
  });

  const createdUserId = result.user.id;

  const databaseIds: (ObjectId | string)[] =
    ObjectId.isValid(createdUserId)
      ? [createdUserId, new ObjectId(createdUserId)]
      : [createdUserId];

  // Find the newly created user
  const createdUser = await users.findOne({
    _id: {
      $in: databaseIds,
    },
    email,
  });

  if (!createdUser) {
    throw new Error(
      "Created user could not be retrieved"
    );
  }

  // Revoke any session automatically created during signup
  await sessions.deleteMany({
    userId: {
      $in: databaseIds,
    },
  });

  // Assign the privileged role to the new account
  const updateResult = await users.updateOne(
    {
      _id: createdUser._id,
      email,
      role: USER_ROLES.CUSTOMER,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
    },
    {
      $set: {
        role,
        updatedAt: new Date(),
      },
    }
  );

  if (updateResult.modifiedCount !== 1) {
    throw new Error(
      "Account created, but role assignment failed. Manual inspection is required."
    );
  }

  return {
    userId: createdUserId,
    name,
    email,
    role,
    created: true,
  };
};

export const ProvisionAccountService = {
  provisionAccount,
};