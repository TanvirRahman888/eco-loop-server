import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";

import config from "../config/env.js";

import {
  authClient,
  authDb,
} from "../config/authDb.js";

import {
  USER_ROLES,
  USER_ROLE_VALUES,
  ACCOUNT_STATUS,
  ACCOUNT_STATUS_VALUES,
} from "../constants/roles.js";

import {
  SESSION_CONFIG,
} from "../constants/session.js";

import {
  JWT_CONFIG,
} from "../constants/jwt.js";

// =====================================
// Better Auth Configuration
// =====================================

export const auth = betterAuth({
  appName: "EcoLoop",

  baseURL: config.betterAuthUrl,

  basePath: "/api/auth",

  secret: config.betterAuthSecret,

  // =====================================
  // MongoDB Database Adapter
  // =====================================

  database: mongodbAdapter(authDb, {
    client: authClient,
  }),

  // =====================================
  // Trusted Origins
  // =====================================

  trustedOrigins: [
    config.clientUrl,
    config.betterAuthUrl,
  ],

  // =====================================
  // Email and Password Authentication
  // =====================================

  emailAndPassword: {
    enabled: true,

    minPasswordLength: 8,

    maxPasswordLength: 128,

    requireEmailVerification: false,

    autoSignIn: true,
  },

  // =====================================
  // Google OAuth Authentication
  // =====================================

  socialProviders: {
    google: {
      clientId: config.googleClientId,

      clientSecret: config.googleClientSecret,
    },
  },

  // =====================================
  // Additional User Fields
  // =====================================

  user: {
    additionalFields: {
      role: {
        type: USER_ROLE_VALUES,

        required: true,

        defaultValue: USER_ROLES.CUSTOMER,

        input: false,
      },

      accountStatus: {
        type: ACCOUNT_STATUS_VALUES,

        required: true,

        defaultValue: ACCOUNT_STATUS.ACTIVE,

        input: false,
      },

      phone: {
        type: "string",

        required: false,

        input: true,
      },

      address: {
        type: "string",

        required: false,

        input: true,
      },
    },
  },

  // =====================================
  // Session Management
  // =====================================

  session: {
    expiresIn: SESSION_CONFIG.EXPIRES_IN,

    updateAge: SESSION_CONFIG.UPDATE_AGE,

    freshAge: SESSION_CONFIG.FRESH_AGE,

    cookieCache: {
      enabled: false,
    },
  },

  // =====================================
  // Advanced Security Configuration
  // =====================================

  advanced: {
    cookiePrefix: SESSION_CONFIG.COOKIE_PREFIX,

    useSecureCookies:
      config.nodeEnv === "production",

    defaultCookieAttributes: {
      httpOnly: true,

      sameSite: "lax",

      secure: config.nodeEnv === "production",

      path: "/",
    },
  },

  // =====================================
  // JWT Plugin
  // =====================================

  plugins: [
    jwt({
      jwks: {
        keyPairConfig: {
          alg: JWT_CONFIG.ALGORITHM,

          crv: JWT_CONFIG.CURVE,
        },
      },

      jwt: {
        issuer: config.betterAuthUrl,

        audience: JWT_CONFIG.AUDIENCE,

        expirationTime: JWT_CONFIG.EXPIRES_IN,

        definePayload: ({ user, session }) => ({
          userId: user.id,

          email: user.email,

          role: user.role,

          accountStatus: user.accountStatus,

          sessionId: session.id,
        }),
      },
    }),
  ],
});

// =====================================
// Inferred Authentication Types
// =====================================

export type AuthSession =
  typeof auth.$Infer.Session;

export type AuthUser =
  AuthSession["user"];