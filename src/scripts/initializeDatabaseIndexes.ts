import config from "../config/env.js";

import connectDB, {
  disconnectDB,
  getDatabase,
} from "../config/db.js";

import {
  WasteCategory,
  ServiceArea,
  RecyclingCenter,
  CollectionRequest,
  Payment,
  Notification,
} from "../models/index.js";

// =====================================
// Application Models
// =====================================

const models = [
  WasteCategory,
  ServiceArea,
  RecyclingCenter,
  CollectionRequest,
  Payment,
  Notification,
] as const;

// =====================================
// Verify Explicit Authorization
// =====================================

const verifyExecution = (): void => {
  if (
    !process.argv.includes("--apply")
  ) {
    throw new Error(
      "Index initialization requires the --apply argument"
    );
  }

  if (
    config.isProduction &&
    !process.argv.includes(
      "--confirm-production"
    )
  ) {
    throw new Error(
      "Production index initialization requires --confirm-production"
    );
  }
};

// =====================================
// Initialize Application Indexes
// =====================================

const initializeDatabaseIndexes =
  async (): Promise<void> => {
    try {
      verifyExecution();

      await connectDB();

      const database = getDatabase();

      if (
        database.databaseName !== config.dbName
      ) {
        throw new Error(
          "Index initialization refused for unexpected database"
        );
      }

      console.log(
        `Environment: ${config.nodeEnv}`
      );

      let processedModels = 0;

      for (const model of models) {
        console.log(
          `Initializing indexes: ${model.modelName}`
        );

        await model.createCollection();

        await model.createIndexes();

        processedModels++;

        console.log(
          `[PASS] ${model.modelName}`
        );
      }

      console.log(
        `Application models initialized: ${processedModels}/${models.length}`
      );

      console.log(
        "Application index initialization completed"
      );
    } catch {
      console.error(
        "Application index initialization failed. Review database permissions, duplicate records and index definitions."
      );

      process.exitCode = 1;
    } finally {
      try {
        await disconnectDB();
      } catch {
        console.error(
          "Database disconnection failed"
        );

        process.exitCode = 1;
      }
    }
  };

void initializeDatabaseIndexes();