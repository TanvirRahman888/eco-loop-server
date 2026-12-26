import mongoose from "mongoose";

import config from "./env.js";

// =====================================
// Connect Application Database
// =====================================

const connectDB = async (): Promise<typeof mongoose> => {
  const connection = await mongoose.connect(
    config.mongodbUri,
    {
      dbName: config.dbName,

      serverSelectionTimeoutMS: 10000,

      connectTimeoutMS: 10000,

      maxPoolSize: 20,

      minPoolSize: 0,

      // Production indexes must be
      // initialized explicitly.

      autoIndex: !config.isProduction,

      autoCreate: !config.isProduction,
    }
  );

  if (
    connection.connection.name !==
    config.dbName
  ) {
    await mongoose.disconnect();

    throw new Error(
      "Connected to an unexpected application database"
    );
  }

  console.log(
    "Application MongoDB connection established"
  );

  return connection;
};

// =====================================
// Get Application Database
// =====================================

export const getDatabase = () => {
  const { readyState, db } =
    mongoose.connection;

  if (readyState !== 1 || !db) {
    throw new Error(
      "MongoDB is not connected"
    );
  }

  return db;
};

// =====================================
// Get Application MongoDB Client
// =====================================

export const getMongoClient = () => {
  if (
    mongoose.connection.readyState !== 1
  ) {
    throw new Error(
      "MongoDB is not connected"
    );
  }

  return mongoose.connection.getClient();
};

// =====================================
// Check Application Database Health
// =====================================

export const checkDatabaseHealth =
  async (): Promise<boolean> => {
    try {
      const database = getDatabase();

      await database.command(
        { ping: 1 },
        { timeoutMS: 3000 }
      );

      return true;
    } catch {
      return false;
    }
  };

// =====================================
// Disconnect Application Database
// =====================================

export const disconnectDB =
  async (): Promise<void> => {
    await mongoose.disconnect();
  };

export default connectDB;