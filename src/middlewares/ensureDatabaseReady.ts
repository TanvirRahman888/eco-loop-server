import type {
  RequestHandler,
} from "express";

import {
  initializeDatabase,
} from "../config/initializeDatabase.js";

import {
  ServerLifecycle,
} from "../utils/serverLifecycle.js";

// =====================================
// Ensure Application Database Readiness
// =====================================

const ensureDatabaseReady:
  RequestHandler = async (
    _req,
    res,
    next
  ): Promise<void> => {
    try {
      if (
        ServerLifecycle.getState()
          .isShuttingDown
      ) {
        res.setHeader(
          "Cache-Control",
          "no-store"
        );

        res.status(503).json({
          success: false,

          message:
            "EcoLoop API is temporarily unavailable",
        });

        return;
      }

      await initializeDatabase();

      next();
    } catch {
      res.setHeader(
        "Cache-Control",
        "no-store"
      );

      res.status(503).json({
        success: false,

        message:
          "Database is temporarily unavailable",
      });
    }
  };

export default ensureDatabaseReady;