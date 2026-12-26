import mongoose from "mongoose";

import config from "../config/env.js";

// =====================================
// Allowed Integration Test Databases
// =====================================

export const TEST_DATABASES = {
  GENERAL: "EcoLoop_database_integration_test",

  PAYMENT: "EcoCycle_payment_integration_test",
} as const;

type TestDatabaseName =
  (typeof TEST_DATABASES)[keyof typeof TEST_DATABASES];

// =====================================
// Validate Test Database Safety
// =====================================

const validateTestDatabase = (
  databaseName: TestDatabaseName
): void => {
  if (config.nodeEnv !== "development") {
    throw new Error(
      "Integration tests require development mode"
    );
  }

  if (config.sslcommerzIsLive) {
    throw new Error(
      "Integration tests cannot use live payments"
    );
  }

  if (
    !Object.values(TEST_DATABASES).includes(
      databaseName
    )
  ) {
    throw new Error(
      "Unauthorized test database"
    );
  }

  if (
    databaseName.toLowerCase() ===
    config.dbName.toLowerCase()
  ) {
    throw new Error(
      "Test database cannot be the application database"
    );
  }
};

// =====================================
// Connect To Isolated Test Database
// =====================================

export const connectTestDatabase = async (
  databaseName: TestDatabaseName
): Promise<typeof mongoose> => {
  validateTestDatabase(databaseName);

  if (mongoose.connection.readyState !== 0) {
    throw new Error(
      "An existing MongoDB connection is already present"
    );
  }

  const connection = await mongoose.connect(
    config.mongodbUri,
    {
      dbName: databaseName,

      autoIndex: true,

      autoCreate: true,

      serverSelectionTimeoutMS: 10000,
    }
  );

  if (
    connection.connection.name !== databaseName
  ) {
    await mongoose.disconnect();

    throw new Error(
      "Connected to an unexpected test database"
    );
  }

  console.log(
    `Connected to isolated test database: ${databaseName}`
  );

  return connection;
};