
import { Router } from "express";

import {
  PaymentController,
} from "../controllers/payment.controller.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

import {
  PaymentRateLimit,
} from "../middlewares/paymentRateLimit.js";

import {
  PaymentCallbackGuard,
} from "../middlewares/paymentCallbackGuard.js";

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

  PaymentRateLimit.initiation,

  PaymentController.initiatePayment
);

// =====================================
// Customer: Get Own Payment History
// =====================================

customerRouter.get(
  "/",

  requireAuth,

  authorizeRoles(USER_ROLES.CUSTOMER),

  PaymentRateLimit.customerQueries,

  PaymentController.getCustomerPayments
);

// =====================================
// Customer: Get Own Payment Details
// =====================================

customerRouter.get(
  "/:id",

  requireAuth,

  authorizeRoles(USER_ROLES.CUSTOMER),

  PaymentRateLimit.customerQueries,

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

  authorizeRoles(USER_ROLES.ADMIN),

  PaymentRateLimit.adminQueries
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
// Shared Callback Request Protection
// =====================================

const callbackGuards = [
  PaymentCallbackGuard.requireSupportedContentType,

  PaymentCallbackGuard.parseFormBody,

  PaymentCallbackGuard.parseJsonBody,

  PaymentCallbackGuard.validateBody,
];

// =====================================
// SSLCOMMERZ Success Callback
// =====================================

gatewayRouter.post(
  "/success",

  PaymentCallbackGuard.setSecurityHeaders,

  PaymentRateLimit.browserCallbacks,

  ...callbackGuards,

  PaymentController.handleSuccess
);

// =====================================
// SSLCOMMERZ Failure Callback
// =====================================

gatewayRouter.post(
  "/fail",

  PaymentCallbackGuard.setSecurityHeaders,

  PaymentRateLimit.browserCallbacks,

  ...callbackGuards,

  PaymentController.handleFailure
);

// =====================================
// SSLCOMMERZ Cancellation Callback
// =====================================

gatewayRouter.post(
  "/cancel",

  PaymentCallbackGuard.setSecurityHeaders,

  PaymentRateLimit.browserCallbacks,

  ...callbackGuards,

  PaymentController.handleCancellation
);

// =====================================
// SSLCOMMERZ Instant Payment Notification
// =====================================

gatewayRouter.post(
  "/ipn",

  PaymentCallbackGuard.setSecurityHeaders,

  PaymentRateLimit.ipn,

  ...callbackGuards,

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
