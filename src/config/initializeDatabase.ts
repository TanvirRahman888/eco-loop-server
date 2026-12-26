import mongoose from "mongoose";

import connectDB, {
  checkDatabaseHealth,
} from "./db.js";

import {
  connectAuthDB,
  checkAuthDatabaseHealth,
} from "./authDb.js";

import {
  ServerLifecycle,
} from "../utils/serverLifecycle.js";

// =====================================
// Shared Initialization State
// =====================================

let initializationPromise:
  Promise<void> | null = null;

let initialized = false;

// =====================================
// Initialize Application Databases
// =====================================

const initialize = async (): Promise<void> => {
  if (
    mongoose.connection.readyState !== 1
  ) {
    await connectDB();
  }

  await connectAuthDB();

  const [
    applicationDatabaseReady,

    authenticationDatabaseReady,
  ] = await Promise.all([
    checkDatabaseHealth(),

    checkAuthDatabaseHealth(),
  ]);

  if (
    !applicationDatabaseReady ||
    !authenticationDatabaseReady
  ) {
    throw new Error(
      "Database initialization failed"
    );
  }

  initialized = true;

  ServerLifecycle.markReady();
};

// =====================================
// Ensure Database Initialization
// =====================================

export const initializeDatabase =
  async (): Promise<void> => {
    if (
      initialized &&
      mongoose.connection.readyState === 1
    ) {
      return;
    }

    if (!initializationPromise) {
      initializationPromise = initialize()
        .catch((error: unknown) => {
          initialized = false;

          throw error;
        })
        .finally(() => {
          initializationPromise = null;
        });
    }

    await initializationPromise;
  };