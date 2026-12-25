import {
  getCurrentAdapter,
} from "@better-auth/core/context";

import {
  ACCOUNT_STATUS,
  USER_ROLE_VALUES,
} from "../constants/roles.js";

import {
  normalizeSessionGeneration,
} from "./sessionGeneration.js";

// =====================================
// Authentication Account Document
// =====================================

interface IAuthenticationAccount {
  id: string;

  role: string;

  accountStatus: string;

  sessionGeneration?: number;
}

// =====================================
// Validate Session Account Eligibility
// =====================================

export const validateSessionAccount = async (
  userId: string,

  baseAdapter: Parameters<
    typeof getCurrentAdapter
  >[0],
): Promise<number | null> => {
  if (
    typeof userId !== "string" ||
    userId.trim() === "" ||
    userId.length > 128
  ) {
    return null;
  }

  // Use Better Auth's current adapter,
  // including its transaction context.

  const adapter =
    await getCurrentAdapter(baseAdapter);

  const user =
    await adapter.findOne<IAuthenticationAccount>({
      model: "user",

      where: [
        {
          field: "id",

          value: userId,
        },
      ],
    });

  if (!user) {
    return null;
  }

  const validRole =
    USER_ROLE_VALUES.some(
      (role) => role === user.role
    );

  if (
    !validRole ||
    user.accountStatus !== ACCOUNT_STATUS.ACTIVE
  ) {
    return null;
  }

  return normalizeSessionGeneration(
    user.sessionGeneration
  );
};