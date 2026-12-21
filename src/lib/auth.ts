import { betterAuth } from "better-auth";

import {
  mongodbAdapter,
} from "better-auth/adapters/mongodb";

import config from "../config/env.js";

import {
  authClient,
  authDb,
} from "../config/authDb.js";

export const auth = betterAuth({
  appName: "EcoLoop",

  baseURL: config.betterAuthUrl,

  basePath: "/api/auth",

  secret: config.betterAuthSecret,

  database: mongodbAdapter(authDb, {
    client: authClient,
  }),

  trustedOrigins: [
    config.clientUrl,
  ],
});

// =====================================
// Inferred Authentication Types
// =====================================

export type AuthSession =
  typeof auth.$Infer.Session;

export type AuthUser =
  AuthSession["user"];