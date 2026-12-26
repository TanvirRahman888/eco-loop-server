import { MongoClient } from "mongodb";

import config from "./env.js";

// =====================================
// Authentication MongoDB Client
// =====================================

const authClient = new MongoClient(
  config.mongodbUri,
  {
    serverSelectionTimeoutMS: 10000,

    connectTimeoutMS: 10000,

    maxPoolSize: 10,

    minPoolSize: 0,
  }
);

// =====================================
// Authentication Database
// =====================================

const authDb = authClient.db(
  config.dbName
);

// =====================================
// Connect Authentication Database
// =====================================

export const connectAuthDB =
  async (): Promise<void> => {
    await authClient.connect();

    if (
      authDb.databaseName !== config.dbName
    ) {
      await authClient.close();

      throw new Error(
        "Unexpected authentication database"
      );
    }

    await authDb.command(
      { ping: 1 },
      { timeoutMS: 5000 }
    );

    console.log(
      "Authentication MongoDB connection established"
    );
  };

// =====================================
// Check Authentication Database Health
// =====================================

export const checkAuthDatabaseHealth =
  async (): Promise<boolean> => {
    try {
      await authDb.command(
        { ping: 1 },
        { timeoutMS: 3000 }
      );

      return true;
    } catch {
      return false;
    }
  };

// =====================================
// Disconnect Authentication Database
// =====================================

export const disconnectAuthDB =
  async (): Promise<void> => {
    await authClient.close();
  };

// =====================================
// Existing Database Exports
// =====================================

export {
  authClient,
  authDb,
};