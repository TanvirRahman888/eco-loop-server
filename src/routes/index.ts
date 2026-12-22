
import { Router } from "express";
import mongoose from "mongoose";

import sendResponse from "../utils/sendResponse.js";

import userRoutes from "./user.routes.js";

import {
  publicWasteCategoryRoutes,
  adminWasteCategoryRoutes,
} from "./wasteCategory.routes.js";

const router = Router();

// =====================================
// API Health Check
// =====================================

router.get("/health", (_req, res) => {
  const isConnected =
    mongoose.connection.readyState === 1;

  return sendResponse(res, {
    statusCode: isConnected ? 200 : 503,

    success: isConnected,

    message: isConnected
      ? "EcoLoop API is running successfully"
      : "Database is unavailable",

    data: {
      server: "running",

      database: isConnected
        ? "connected"
        : "disconnected",

      uptime: Math.floor(process.uptime()),

      timestamp: new Date().toISOString(),
    },
  });
});

// =====================================
// User Routes
// =====================================

router.use(
  "/users",
  userRoutes
);

// =====================================
// Public Waste Category Routes
// =====================================

router.use(
  "/waste-categories",
  publicWasteCategoryRoutes
);

// =====================================
// Admin Waste Category Routes
// =====================================

router.use(
  "/admin/waste-categories",
  adminWasteCategoryRoutes
);

// =====================================
// Export Main Router
// =====================================

export default router;
