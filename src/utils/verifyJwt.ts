import {
  createRemoteJWKSet,
  jwtVerify,
} from "jose";

import config from "../config/env.js";

import {
  JWT_CONFIG,
} from "../constants/jwt.js";

import {
  USER_ROLE_VALUES,
  ACCOUNT_STATUS_VALUES,
} from "../constants/roles.js";

import type {
  IJwtPayload,
} from "../interfaces/jwt.interface.js";

// =====================================
// JSON Web Key Set
// =====================================

const jwks = createRemoteJWKSet(
  new URL(
    "/api/auth/jwks",
    config.betterAuthUrl
  )
);

// =====================================
// Verify JWT
// =====================================

export const verifyJwt = async (
  token: string
): Promise<IJwtPayload> => {
  const { payload } = await jwtVerify(
    token,
    jwks,
    {
      issuer: config.betterAuthUrl,

      audience: JWT_CONFIG.AUDIENCE,

      algorithms: [
        JWT_CONFIG.ALGORITHM,
      ],

      requiredClaims: [
        "sub",
        "iat",
        "exp",
        "iss",
        "aud",
      ],
    }
  );

  // =====================================
  // Validate Custom Claims
  // =====================================

  if (
    typeof payload.sub !== "string" ||
    typeof payload.userId !== "string" ||
    payload.sub !== payload.userId ||
    typeof payload.email !== "string" ||
    typeof payload.sessionId !== "string" ||
    typeof payload.role !== "string" ||
    typeof payload.accountStatus !== "string" ||
    typeof payload.iat !== "number" ||
    typeof payload.exp !== "number"
  ) {
    throw new Error("Invalid JWT payload");
  }

  const isValidRole = USER_ROLE_VALUES.some(
    (role) => role === payload.role
  );

  if (!isValidRole) {
    throw new Error("Invalid JWT user role");
  }

  const isValidAccountStatus =
    ACCOUNT_STATUS_VALUES.some(
      (status) => status === payload.accountStatus
    );

  if (!isValidAccountStatus) {
    throw new Error("Invalid JWT account status");
  }

  return payload as IJwtPayload;
};