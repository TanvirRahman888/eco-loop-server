
import { Router } from "express";

import {
  PaymentController,
} from "../controllers/payment.controller.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

// =====================================
// CUSTOMER PAYMENT ROUTER
// =====================================

const customerRouter = Router();

// =====================================
// Customer: Initiate SSLCOMMERZ Payment
// =====================================

customerRouter.post(
  "/initiate",

  requireAuth,

  authorizeRoles(USER_ROLES.CUSTOMER),

  PaymentController.initiatePayment
);

// =====================================
// Customer: Get Own Payment History
// =====================================

customerRouter.get(
  "/",

  requireAuth,

  authorizeRoles(USER_ROLES.CUSTOMER),

  PaymentController.getCustomerPayments
);

// =====================================
// Customer: Get Own Payment Details
// =====================================

customerRouter.get(
  "/:id",

  requireAuth,

  authorizeRoles(USER_ROLES.CUSTOMER),

  PaymentController.getCustomerPaymentById
);

// =====================================
// ADMIN PAYMENT ROUTER
// =====================================

const adminRouter = Router();

// =====================================
// Admin Authentication and Authorization
// =====================================

adminRouter.use(
  requireAuth,

  authorizeRoles(USER_ROLES.ADMIN)
);

// =====================================
// Admin: Get All Payments
// =====================================

adminRouter.get(
  "/",

  PaymentController.getAdminPayments
);

// =====================================
// Admin: Get Payment Details
// =====================================

adminRouter.get(
  "/:id",

  PaymentController.getAdminPaymentById
);

// =====================================
// GATEWAY PAYMENT ROUTER
// =====================================

const gatewayRouter = Router();

// =====================================
// SSLCOMMERZ Success Callback
// =====================================

gatewayRouter.post(
  "/success",

  PaymentController.handleSuccess
);

// =====================================
// SSLCOMMERZ Failure Callback
// =====================================

gatewayRouter.post(
  "/fail",

  PaymentController.handleFailure
);

// =====================================
// SSLCOMMERZ Cancellation Callback
// =====================================

gatewayRouter.post(
  "/cancel",

  PaymentController.handleCancellation
);

// =====================================
// SSLCOMMERZ Instant Payment Notification
// =====================================

gatewayRouter.post(
  "/ipn",

  PaymentController.handleIPN
);

// =====================================
// Export Payment Routers
// =====================================

export {
  customerRouter as customerPaymentRoutes,

  adminRouter as adminPaymentRoutes,

  gatewayRouter as gatewayPaymentRoutes,
};
