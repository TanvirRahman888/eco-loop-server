import mongoose from "mongoose";
import type { Server } from "node:http";

import app from "./app.js";
import config from "./config/env.js";
import connectDB from "./config/db.js";
import "./models/index.js";



let server: Server | undefined;

const startServer = async (): Promise<void> => {
  try {
    // Connect to MongoDB
    await connectDB();

    // Start Express server
    server = app.listen(config.port, () => {
      console.log(
        `EcoCycle server running on port ${config.port}`
      );

      console.log(
        `Environment: ${config.nodeEnv}`
      );

      console.log(
        `API URL: ${config.serverUrl}`
      );
    });

    server.on("error", (error: Error) => {
      console.error("Server error:", error.message);

      process.exit(1);
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unknown startup error";

    console.error(
      "Failed to start server:",
      message
    );

    process.exit(1);
  }
};

const shutdown = (signal: string): void => {
  console.log(
    `${signal} received. Shutting down...`
  );

  const forceShutdown = setTimeout(() => {
    process.exit(1);
  }, 10000);

  forceShutdown.unref();

  const closeDatabase = async (): Promise<void> => {
    try {
      await mongoose.disconnect();

      console.log("MongoDB connection closed");

      clearTimeout(forceShutdown);

      process.exit(0);
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unknown shutdown error";

      console.error("Shutdown error:", message);

      process.exit(1);
    }
  };

  if (server) {
    server.close(() => {
      void closeDatabase();
    });
  } else {
    void closeDatabase();
  }
};

process.once("SIGTERM", () => {
  shutdown("SIGTERM");
});

process.once("SIGINT", () => {
  shutdown("SIGINT");
});

void startServer();