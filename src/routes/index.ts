import { Router } from "express";

import mongoose from "mongoose";

import sendResponse from "../utils/sendResponse.js";

import userRoutes from "./user.routes.js";

import {
  publicWasteCategoryRoutes,
  adminWasteCategoryRoutes,
} from "./wasteCategory.routes.js";

import {
  publicServiceAreaRoutes,
  adminServiceAreaRoutes,
} from "./serviceArea.routes.js";

import {
  activeRecyclingCenterRoutes,
  adminRecyclingCenterRoutes,
} from "./recyclingCenter.routes.js";

import {
  customerCollectionRequestRoutes,
  adminCollectionRequestRoutes,
  operatorCollectionRequestRoutes,
} from "./collectionRequest.routes.js";

import {
  customerPaymentRoutes,
  adminPaymentRoutes,
} from "./payment.routes.js";

import notificationRoutes from "./notification.routes.js";

import {
  adminDashboardRoutes,
  operatorDashboardRoutes,
  customerDashboardRoutes,
} from "./dashboard.routes.js";

import {
  adminUserManagementRoutes,

  adminOperatorManagementRoutes,
} from "./userManagement.routes.js";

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
// Public Service Area Routes
// =====================================

router.use(
  "/service-areas",
  publicServiceAreaRoutes
);

// =====================================
// Admin Service Area Routes
// =====================================

router.use(
  "/admin/service-areas",
  adminServiceAreaRoutes
);

// =====================================
// Active Recycling Center Routes
// Admin and Operator
// =====================================

router.use(
  "/recycling-centers",
  activeRecyclingCenterRoutes
);

// =====================================
// Admin Recycling Center Routes
// =====================================

router.use(
  "/admin/recycling-centers",
  adminRecyclingCenterRoutes
);

// =====================================
// Customer Collection Request Routes
// =====================================

router.use(
  "/collection-requests",
  customerCollectionRequestRoutes
);

// =====================================
// Admin Collection Request Routes
// =====================================

router.use(
  "/admin/collection-requests",
  adminCollectionRequestRoutes
);

// =====================================
// Operator Collection Request Routes
// =====================================

router.use(
  "/operator/collection-requests",
  operatorCollectionRequestRoutes
);

// =====================================
// Customer Payment Routes
// =====================================

router.use(
  "/payments",
  customerPaymentRoutes
);

// =====================================
// Admin Payment Routes
// =====================================

router.use(
  "/admin/payments",
  adminPaymentRoutes
);

// =====================================
// Personal Notification Routes
// Customer, Operator and Admin
// =====================================

router.use(
  "/notifications",
  notificationRoutes
);

// =====================================
// Administrator Dashboard Routes
// =====================================

router.use(
  "/admin/dashboard",

  adminDashboardRoutes
);

// =====================================
// Operator Dashboard Routes
// =====================================

router.use(
  "/operator/dashboard",

  operatorDashboardRoutes
);

// =====================================
// Customer Dashboard Routes
// =====================================

router.use(
  "/customer/dashboard",

  customerDashboardRoutes
);

// =====================================
// Administrator User Management Routes
// =====================================

router.use(
  "/admin/users",

  adminUserManagementRoutes
);

// =====================================
// Administrator Operator Management Routes
// =====================================

router.use(
  "/admin/operators",

  adminOperatorManagementRoutes
);

// =====================================
// Export Main Router
// =====================================


export default router;