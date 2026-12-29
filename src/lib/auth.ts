import { betterAuth } from "better-auth";

import { APIError, createAuthMiddleware } from "better-auth/api";

import {
  PASSWORD_POLICY,
  getPasswordPolicyErrors,
} from "../utils/passwordPolicy.js";

import { mongodbAdapter } from "better-auth/adapters/mongodb";

import { jwt, admin } from "better-auth/plugins";

import config from "../config/env.js";

import { authClient, authDb } from "../config/authDb.js";

import {
  USER_ROLES,
  USER_ROLE_VALUES,
  ACCOUNT_STATUS,
  ACCOUNT_STATUS_VALUES,
} from "../constants/roles.js";

import { SESSION_CONFIG } from "../constants/session.js";

import { JWT_CONFIG } from "../constants/jwt.js";

import { AuthAdminAccess } from "./authAdminAccess.js";

import { validateSessionAccount } from "../utils/validateSessionAccount.js";

import {
  ProfilePolicy,
} from "../utils/profilePolicy.js";

// =====================================
// Disabled Public Administrator Paths
// =====================================

const disabledAdminPaths = [
  "/admin/create-user",
  "/admin/get-user",
  "/admin/list-users",
  "/admin/update-user",
  "/admin/set-role",
  "/admin/ban-user",
  "/admin/unban-user",
  "/admin/remove-user",
  "/admin/set-user-password",
  "/admin/list-user-sessions",
  "/admin/revoke-user-session",
  "/admin/revoke-user-sessions",
  "/admin/impersonate-user",
  "/admin/stop-impersonating",
  "/admin/has-permission",
];

// =====================================
// Better Auth Configuration
// =====================================

export const auth = betterAuth({
  appName: "EcoLoop",

  baseURL: config.betterAuthUrl,

  basePath: "/api/auth",

  secret: config.betterAuthSecret,

  disabledPaths: disabledAdminPaths,

  // =====================================
  // MongoDB Database Adapter
  // =====================================

  database: mongodbAdapter(authDb, {
    client: authClient,

    transaction: true,
  }),

  // =====================================
  // Trusted Origins
  // =====================================

  trustedOrigins: [config.clientUrl, config.betterAuthUrl],

  // =====================================
  // Authentication Rate Limiting
  // =====================================

  rateLimit: {
    enabled: true,

    window: 60,

    max: 100,

    storage: "memory",

    customRules: {
      "/sign-in/email": {
        window: 60,

        max: 5,
      },

      "/sign-up/email": {
        window: 60,

        max: 5,
      },
    },
  },

  // =====================================
  // Email and Password Authentication
  // =====================================

  emailAndPassword: {
    enabled: true,

    minPasswordLength: PASSWORD_POLICY.MIN_LENGTH,

    maxPasswordLength: PASSWORD_POLICY.MAX_LENGTH,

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

      sessionGeneration: {
        type: "number",

        required: false,

        defaultValue: 0,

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
// Authentication Request Hooks
// =====================================

hooks: {
  before: createAuthMiddleware(
    async (context) => {
      // =================================
      // Profile Field Validation
      // =================================

      if (
        context.path === "/update-user" ||
        context.path === "/sign-up/email"
      ) {
        const errors =
          ProfilePolicy.getErrors(
            context.body ?? {},
          );

        if (errors.length > 0) {
          throw new APIError(
            "BAD_REQUEST",
            {
              message: errors.join(" "),
            },
          );
        }
      }

      // =================================
      // Password Policy Validation
      // =================================

      let password: unknown;

      switch (context.path) {
        case "/sign-up/email":
          password =
            context.body?.password;
          break;

        case "/change-password":
        case "/reset-password":
          password =
            context.body?.newPassword;
          break;

        default:
          return;
      }

      const errors =
        getPasswordPolicyErrors(password);

      if (errors.length > 0) {
        throw new APIError(
          "BAD_REQUEST",
          {
            message: errors.join(" "),
          },
        );
      }
    },
  ),
},



  // =====================================
  // Authentication Database Hooks
  // =====================================

  databaseHooks: {
    session: {
      create: {
        before: async (session, context) => {
          if (!context) {
            return false;
          }

          const generation = await validateSessionAccount(
            session.userId,

            context.context.adapter,
          );

          if (generation === null) {
            return false;
          }

          return {
            data: {
              ...session,

              sessionGeneration: generation,
            },
          };
        },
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

    additionalFields: {
      sessionGeneration: {
        type: "number",

        required: false,

        defaultValue: 0,

        input: false,
      },
    },
  },

  /// =====================================
  // Advanced Security Configuration
  // =====================================

  advanced: {
    cookiePrefix: SESSION_CONFIG.COOKIE_PREFIX,

    useSecureCookies: config.isProduction,

    defaultCookieAttributes: {
      httpOnly: true,

      sameSite: config.authCookieSameSite,

      secure: config.isProduction,

      path: "/",
    },
  },

  // =====================================
  // Authentication Plugins
  // =====================================

  plugins: [
    admin({
      defaultRole: USER_ROLES.CUSTOMER,

      adminRoles: [USER_ROLES.ADMIN],

      ac: AuthAdminAccess.accessControl,

      roles: AuthAdminAccess.roles,
    }),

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

export type AuthSession = typeof auth.$Infer.Session;

export type AuthUser = AuthSession["user"];
