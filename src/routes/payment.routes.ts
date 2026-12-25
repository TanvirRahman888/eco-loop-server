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
// Export Payment Routers
// =====================================

export {
  customerRouter as customerPaymentRoutes,
};