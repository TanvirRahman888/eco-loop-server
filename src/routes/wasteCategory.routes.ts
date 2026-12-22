
import { Router } from "express";

import {
  WasteCategoryController,
} from "../controllers/wasteCategory.controller.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

// =====================================
// Public Waste Category Router
// =====================================

const publicRouter = Router();

// Get all active waste categories
publicRouter.get(
  "/",
  WasteCategoryController.getPublicWasteCategories
);

// Get active waste category by ID
publicRouter.get(
  "/:id",
  WasteCategoryController.getPublicWasteCategoryById
);

// =====================================
// Admin Waste Category Router
// =====================================

const adminRouter = Router();

// Protect all admin waste category routes
adminRouter.use(
  requireAuth,
  authorizeRoles(USER_ROLES.ADMIN)
);

// =====================================
// Admin: Get All Waste Categories
// =====================================

adminRouter.get(
  "/",
  WasteCategoryController.getAllWasteCategories
);

// =====================================
// Admin: Get Waste Category By ID
// =====================================

adminRouter.get(
  "/:id",
  WasteCategoryController.getWasteCategoryById
);

// =====================================
// Admin: Create Waste Category
// =====================================

adminRouter.post(
  "/",
  WasteCategoryController.createWasteCategory
);

// =====================================
// Admin: Update Waste Category
// =====================================

adminRouter.patch(
  "/:id",
  WasteCategoryController.updateWasteCategory
);

// =====================================
// Admin: Delete or Deactivate Category
// =====================================

adminRouter.delete(
  "/:id",
  WasteCategoryController.deleteWasteCategory
);

// =====================================
// Export Waste Category Routers
// =====================================

export {
  publicRouter as publicWasteCategoryRoutes,
  adminRouter as adminWasteCategoryRoutes,
};
