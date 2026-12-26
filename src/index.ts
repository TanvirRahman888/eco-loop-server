import type { Server } from "node:http";

import app from "./app.js";

import config from "./config/env.js";

import connectDB, {
  checkDatabaseHealth,
  disconnectDB,
} from "./config/db.js";

import {
  connectAuthDB,
  checkAuthDatabaseHealth,
  disconnectAuthDB,
} from "./config/authDb.js";

import {
  ServerLifecycle,
} from "./utils/serverLifecycle.js";

import "./models/index.js";

// =====================================
// Server Configuration
// =====================================

let server: Server | undefined;

const SHUTDOWN_TIMEOUT_MS = 15000;

// =====================================
// Close Database Connections
// =====================================

const closeDatabaseConnections =
  async (): Promise<void> => {
    const results = await Promise.allSettled([
      disconnectDB(),

      disconnectAuthDB(),
    ]);

    const failed = results.some(
      (result) =>
        result.status === "rejected"
    );

    if (failed) {
      throw new Error(
        "One or more database connections failed to close"
      );
    }

    console.log(
      "All database connections closed"
    );
  };

// =====================================
// Shutdown Server
// =====================================

const shutdown = async (
  reason: string,

  exitCode = 0
): Promise<void> => {
  if (!ServerLifecycle.beginShutdown()) {
    return;
  }

  console.log(
    `${reason}. Shutting down EcoLoop API...`
  );

  const forceShutdown = setTimeout(() => {
    console.error(
      "Graceful shutdown deadline exceeded"
    );

    server?.closeAllConnections();

    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);

  forceShutdown.unref();

  let finalExitCode = exitCode;

  try {
    if (server?.listening) {
      await new Promise<void>(
        (resolve, reject) => {
          server!.close((error) => {
            if (error) {
              reject(error);

              return;
            }

            resolve();
          });
        }
      );

      console.log(
        "HTTP server closed"
      );
    }
  } catch {
    console.error(
      "HTTP server shutdown failed"
    );

    finalExitCode = 1;
  }

  try {
    await closeDatabaseConnections();
  } catch {
    console.error(
      "Database shutdown failed"
    );

    finalExitCode = 1;
  } finally {
    clearTimeout(forceShutdown);

    process.exit(finalExitCode);
  }
};

// =====================================
// Start EcoLoop API
// =====================================

const startServer =
  async (): Promise<void> => {
    try {
      // Connect application database.

      await connectDB();

      if (
        ServerLifecycle.getState()
          .isShuttingDown
      ) {
        return;
      }

      // Connect authentication database.

      await connectAuthDB();

      if (
        ServerLifecycle.getState()
          .isShuttingDown
      ) {
        return;
      }

      // Verify both database connections.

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
          "Database readiness verification failed"
        );
      }

      if (
        ServerLifecycle.getState()
          .isShuttingDown
      ) {
        return;
      }

      // Start HTTP server.

      server = app.listen(
        config.port,

        () => {
          ServerLifecycle.markReady();

          console.log(
            `EcoLoop server running on port ${config.port}`
          );

          console.log(
            `Environment: ${config.nodeEnv}`
          );

          console.log(
            `API URL: ${config.serverUrl}`
          );

          console.log(
            "Application and authentication databases are ready"
          );
        }
      );

      // Handle HTTP server errors.

      server.on("error", () => {
        console.error(
          "HTTP server error"
        );

        void shutdown(
          "HTTP server failure",

          1
        );
      });
    } catch {
      console.error(
        "EcoLoop API startup failed. Check environment configuration, database connectivity and server port availability."
      );

      await shutdown(
        "Startup failure",

        1
      );
    }
  };

// =====================================
// Operating System Shutdown Signals
// =====================================

process.once("SIGTERM", () => {
  void shutdown("SIGTERM received");
});

process.once("SIGINT", () => {
  void shutdown("SIGINT received");
});

// =====================================
// Start Application
// =====================================

void startServer();