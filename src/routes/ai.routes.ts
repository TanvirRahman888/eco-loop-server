
import { Router } from "express";

import type {
  RequestHandler,
} from "express";

import {
  USER_ROLES,
} from "../constants/roles.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

import {
  AIRateLimit,
} from "../middlewares/aiRateLimit.js";

import {
  AIController,
} from "../controllers/ai.controller.js";

const router = Router();

// =====================================
// Prevent AI Response Caching
// =====================================

const preventAICaching: RequestHandler = (
  _req,
  res,
  next,
) => {
  res.setHeader(
    "Cache-Control",
    "no-store, max-age=0",
  );

  next();
};

// =====================================
// Customer AI Authentication
// =====================================

router.use(
  preventAICaching,

  requireAuth,

  authorizeRoles(
    USER_ROLES.CUSTOMER,
  ),
);

// =====================================
// Customer AI Chat Route
// =====================================

router.post(
  "/chat",

  AIRateLimit.chat,

  AIController.chat,
);

// =====================================
// Export Customer AI Routes
// =====================================

export default router;
