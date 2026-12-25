import { Router } from "express";

import type {
  RequestHandler,
} from "express";

import {
  DashboardController,
} from "../controllers/dashboard.controller.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

// =====================================
// Initialize Dashboard Routers
// =====================================

const adminRouter = Router();

const operatorRouter = Router();

const customerRouter = Router();

// =====================================
// Prevent Private Dashboard Caching
// =====================================

const preventDashboardCaching: RequestHandler = (
  _req,

  res,

  next
) => {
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
// Administrator Dashboard Routes
// =====================================

adminRouter.use(
  preventDashboardCaching,

  requireAuth,

  authorizeRoles(USER_ROLES.ADMIN)
);

adminRouter.get(
  "/",

  DashboardController.getAdminDashboard
);

// =====================================
// Operator Dashboard Routes
// =====================================

operatorRouter.use(
  preventDashboardCaching,

  requireAuth,

  authorizeRoles(USER_ROLES.OPERATOR)
);

operatorRouter.get(
  "/",

  DashboardController.getOperatorDashboard
);

// =====================================
// Customer Dashboard Routes
// =====================================

customerRouter.use(
  preventDashboardCaching,

  requireAuth,

  authorizeRoles(USER_ROLES.CUSTOMER)
);

customerRouter.get(
  "/",

  DashboardController.getCustomerDashboard
);

// =====================================
// Export Dashboard Routers
// =====================================

export {
  adminRouter as adminDashboardRoutes,

  operatorRouter as operatorDashboardRoutes,

  customerRouter as customerDashboardRoutes,
};