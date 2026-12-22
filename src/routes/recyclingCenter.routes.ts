import { Router } from "express";

import {
  RecyclingCenterController,
} from "../controllers/recyclingCenter.controller.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

// =====================================
// Active Recycling Center Router
// Admin and Operator
// =====================================

const activeRouter = Router();

// Protect all active recycling center routes
activeRouter.use(
  requireAuth,
  authorizeRoles(
    USER_ROLES.ADMIN,
    USER_ROLES.OPERATOR
  )
);

// =====================================
// Get All Active Recycling Centers
// =====================================

activeRouter.get(
  "/",
  RecyclingCenterController
    .getActiveRecyclingCenters
);

// =====================================
// Get Active Recycling Center By ID
// =====================================

activeRouter.get(
  "/:id",
  RecyclingCenterController
    .getActiveRecyclingCenterById
);

// =====================================
// Admin Recycling Center Router
// =====================================

const adminRouter = Router();

// Protect all admin recycling center routes
adminRouter.use(
  requireAuth,
  authorizeRoles(USER_ROLES.ADMIN)
);

// =====================================
// Admin: Get All Recycling Centers
// =====================================

adminRouter.get(
  "/",
  RecyclingCenterController
    .getAllRecyclingCenters
);

// =====================================
// Admin: Get Recycling Center By ID
// =====================================

adminRouter.get(
  "/:id",
  RecyclingCenterController
    .getRecyclingCenterById
);

// =====================================
// Admin: Create Recycling Center
// =====================================

adminRouter.post(
  "/",
  RecyclingCenterController
    .createRecyclingCenter
);

// =====================================
// Admin: Update Recycling Center
// =====================================

adminRouter.patch(
  "/:id",
  RecyclingCenterController
    .updateRecyclingCenter
);

// =====================================
// Admin: Delete or Deactivate Center
// =====================================

adminRouter.delete(
  "/:id",
  RecyclingCenterController
    .deleteRecyclingCenter
);

// =====================================
// Export Recycling Center Routers
// =====================================

export {
  activeRouter as activeRecyclingCenterRoutes,
  adminRouter as adminRecyclingCenterRoutes,
};