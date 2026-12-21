import { Router } from "express";

import {
  UserController,
} from "../controllers/user.controller.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

import config from "../config/env.js";

const router = Router();

// =====================================
// Current User Profile
// =====================================

router.get(
  "/me",
  requireAuth,
  UserController.getMe
);

// =====================================
// Development Authorization Test Routes
// =====================================

if (config.nodeEnv === "development") {
  // Customer only
  router.get(
    "/customer-test",
    requireAuth,
    authorizeRoles(USER_ROLES.CUSTOMER),
    UserController.customerTest
  );

  // Operator only
  router.get(
    "/operator-test",
    requireAuth,
    authorizeRoles(USER_ROLES.OPERATOR),
    UserController.operatorTest
  );

  // Admin only
  router.get(
    "/admin-test",
    requireAuth,
    authorizeRoles(USER_ROLES.ADMIN),
    UserController.adminTest
  );

  // Admin and Operator
  router.get(
    "/management-test",
    requireAuth,
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.OPERATOR
    ),
    UserController.managementTest
  );
}

export default router;