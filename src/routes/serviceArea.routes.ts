
import { Router } from "express";

import {
  ServiceAreaController,
} from "../controllers/serviceArea.controller.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

// =====================================
// Public Service Area Router
// =====================================

const publicRouter = Router();

// Get all active service areas
publicRouter.get(
  "/",
  ServiceAreaController.getPublicServiceAreas
);

// Get active service area by ID
publicRouter.get(
  "/:id",
  ServiceAreaController.getPublicServiceAreaById
);

// =====================================
// Admin Service Area Router
// =====================================

const adminRouter = Router();

// Protect all admin service area routes
adminRouter.use(
  requireAuth,
  authorizeRoles(USER_ROLES.ADMIN)
);

// =====================================
// Admin: Get All Service Areas
// =====================================

adminRouter.get(
  "/",
  ServiceAreaController.getAllServiceAreas
);

// =====================================
// Admin: Get Service Area By ID
// =====================================

adminRouter.get(
  "/:id",
  ServiceAreaController.getServiceAreaById
);

// =====================================
// Admin: Create Service Area
// =====================================

adminRouter.post(
  "/",
  ServiceAreaController.createServiceArea
);

// =====================================
// Admin: Update Service Area
// =====================================

adminRouter.patch(
  "/:id",
  ServiceAreaController.updateServiceArea
);

// =====================================
// Admin: Delete or Deactivate Service Area
// =====================================

adminRouter.delete(
  "/:id",
  ServiceAreaController.deleteServiceArea
);

// =====================================
// Export Service Area Routers
// =====================================

export {
  publicRouter as publicServiceAreaRoutes,
  adminRouter as adminServiceAreaRoutes,
};
