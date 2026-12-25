
import { Router } from "express";

import {
  CollectionRequestController,
} from "../controllers/collectionRequest.controller.js";

import {
  RecyclingController,
} from "../controllers/recycling.controller.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

// =====================================
// CUSTOMER COLLECTION REQUEST ROUTER
// =====================================

const customerRouter = Router();

// Protect all customer collection request routes
customerRouter.use(
  requireAuth,
  authorizeRoles(USER_ROLES.CUSTOMER)
);

// =====================================
// Customer: Create Collection Request
// =====================================

customerRouter.post(
  "/",
  CollectionRequestController
    .createCollectionRequest
);

// =====================================
// Customer: Get Own Collection Requests
// =====================================

customerRouter.get(
  "/",
  CollectionRequestController
    .getCustomerCollectionRequests
);

// =====================================
// Customer: Get Own Request By ID
// =====================================

customerRouter.get(
  "/:id",
  CollectionRequestController
    .getCustomerCollectionRequestById
);

// =====================================
// Customer: Cancel Own Collection Request
// =====================================

customerRouter.patch(
  "/:id/cancel",
  CollectionRequestController
    .cancelCustomerCollectionRequest
);

// =====================================
// ADMIN COLLECTION REQUEST ROUTER
// =====================================

const adminRouter = Router();

// Protect all admin collection request routes
adminRouter.use(
  requireAuth,
  authorizeRoles(USER_ROLES.ADMIN)
);

// =====================================
// Admin: Get All Collection Requests
// =====================================

adminRouter.get(
  "/",
  CollectionRequestController
    .getAllCollectionRequests
);

// =====================================
// Admin: Get Collection Request By ID
// =====================================

adminRouter.get(
  "/:id",
  CollectionRequestController
    .getCollectionRequestById
);

// =====================================
// Admin: Approve and Assign Operator
// =====================================

adminRouter.patch(
  "/:id/approve",
  CollectionRequestController
    .approveCollectionRequest
);

// =====================================
// Admin: Reject Collection Request
// =====================================

adminRouter.patch(
  "/:id/reject",
  CollectionRequestController
    .rejectCollectionRequest
);

// =====================================
// Admin: Reassign Collection Operator
// =====================================

adminRouter.patch(
  "/:id/reassign",
  CollectionRequestController
    .reassignCollectionRequestOperator
);

// =====================================
// Admin: Cancel Collection Request
// =====================================

adminRouter.patch(
  "/:id/cancel",
  CollectionRequestController
    .cancelAdminCollectionRequest
);

// =====================================
// OPERATOR COLLECTION REQUEST ROUTER
// =====================================

const operatorRouter = Router();

// Protect all operator collection request routes
operatorRouter.use(
  requireAuth,
  authorizeRoles(USER_ROLES.OPERATOR)
);

// =====================================
// Operator: Get Assigned Requests
// =====================================

operatorRouter.get(
  "/",
  CollectionRequestController
    .getOperatorCollectionRequests
);

// =====================================
// Operator: Get Assigned Request By ID
// =====================================

operatorRouter.get(
  "/:id",
  CollectionRequestController
    .getOperatorCollectionRequestById
);

// =====================================
// Operator: Schedule Collection Request
// =====================================

operatorRouter.patch(
  "/:id/schedule",
  CollectionRequestController
    .scheduleCollectionRequest
);

// =====================================
// Operator: Record Actual Waste Collection
// =====================================

operatorRouter.patch(
  "/:id/collect",
  CollectionRequestController
    .collectWaste
);

// =====================================
// Operator: Confirm Final Collection Fee
// =====================================

operatorRouter.patch(
  "/:id/confirm-fee",
  CollectionRequestController
    .confirmFinalFee
);

// =====================================
// Operator: Process Waste Recycling
// =====================================

operatorRouter.patch(
  "/:id/process-recycling",

  RecyclingController
    .processRecycling
);

// =====================================
// Operator: Complete Collection Request
// =====================================

operatorRouter.patch(
  "/:id/complete",

  RecyclingController
    .completeCollectionRequest
);

// =====================================
// Export Collection Request Routers
// =====================================

export {
  customerRouter as customerCollectionRequestRoutes,

  adminRouter as adminCollectionRequestRoutes,

  operatorRouter as operatorCollectionRequestRoutes,
};
