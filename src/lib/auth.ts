import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";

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
});

// =====================================
// Inferred Authentication Types
// =====================================

export type AuthSession =
  typeof auth.$Infer.Session;

export type AuthUser =
  AuthSession["user"];