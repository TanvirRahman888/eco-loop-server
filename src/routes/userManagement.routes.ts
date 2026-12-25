import { Router } from "express";

import type {
  RequestHandler,
} from "express";

import {
  USER_ROLES,
} from "../constants/roles.js";

import {
  UserManagementController,
} from "../controllers/userManagement.controller.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";
// =====================================
// Initialize Routers
// =====================================

const adminUserRouter = Router();

const adminOperatorRouter = Router();

// =====================================
// Prevent Sensitive Response Caching
// =====================================

const preventUserManagementCaching:
  RequestHandler = (_req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "private, no-store, max-age=0"
    );

    res.setHeader(
      "Pragma",
      "no-cache"
    );

    next();
  };

// =====================================
// Administrator User Route Protection
// =====================================

adminUserRouter.use(
  preventUserManagementCaching,

  requireAuth,

  authorizeRoles(USER_ROLES.ADMIN)
);

// =====================================
// Administrator Operator Route Protection
// =====================================

adminOperatorRouter.use(
  preventUserManagementCaching,

  requireAuth,

  authorizeRoles(USER_ROLES.ADMIN)
);

// =====================================
// List Users
// =====================================

adminUserRouter.get(
  "/",

  UserManagementController.listUsers
);

// =====================================
// Get User Details
// =====================================

adminUserRouter.get(
  "/:id",

  UserManagementController.getUserById
);

// =====================================
// Update Account Status
// =====================================

adminUserRouter.patch(
  "/:id/status",

  UserManagementController.updateAccountStatus
);

// =====================================
// List Active Operators
// =====================================

adminOperatorRouter.get(
  "/",

  UserManagementController.listActiveOperators
);

// =====================================
// Create Operator
// =====================================

adminOperatorRouter.post(
  "/",

  UserManagementController.createOperator
);

// =====================================
// Export Administrator Routers
// =====================================

export {
  adminUserRouter as adminUserManagementRoutes,

  adminOperatorRouter as adminOperatorManagementRoutes,
};