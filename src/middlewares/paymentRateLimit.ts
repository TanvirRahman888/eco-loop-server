
import {
  rateLimit,
  ipKeyGenerator,
} from "express-rate-limit";

import type {
  Request,
  RequestHandler,
} from "express";

// =====================================
// Rate Limit Window Constants
// =====================================

const ONE_MINUTE =
  60 * 1000;

const FIFTEEN_MINUTES =
  15 * ONE_MINUTE;

// =====================================
// Resolve Authenticated Rate Limit Key
// =====================================

const getAuthenticatedKey = (
  req: Request
): string => {
  if (req.user?.userId) {
    return `user:${req.user.userId}`;
  }

  return `ip:${ipKeyGenerator(
    req.ip ?? req.socket.remoteAddress ?? "unknown"
  )}`;
};

// =====================================
// Common Rate Limit Response
// =====================================

const handleRateLimit: RequestHandler = (
  _req,
  res
) => {
  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  res.status(429).json({
    success: false,

    message:
      "Too many payment requests. Please try again later.",
  });
};

// =====================================
// Customer Payment Initiation
// =====================================

const initiation = rateLimit({
  windowMs: FIFTEEN_MINUTES,

  limit: 10,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  keyGenerator:
    getAuthenticatedKey,

  handler:
    handleRateLimit,
});

// =====================================
// Customer Payment Queries
// =====================================

const customerQueries = rateLimit({
  windowMs: ONE_MINUTE,

  limit: 120,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  keyGenerator:
    getAuthenticatedKey,

  handler:
    handleRateLimit,
});

// =====================================
// Administrator Payment Queries
// =====================================

const adminQueries = rateLimit({
  windowMs: ONE_MINUTE,

  limit: 180,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  keyGenerator:
    getAuthenticatedKey,

  handler:
    handleRateLimit,
});

// =====================================
// Browser Payment Callbacks
// =====================================

const browserCallbacks = rateLimit({
  windowMs: ONE_MINUTE,

  limit: 120,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  handler:
    handleRateLimit,
});

// =====================================
// Gateway Instant Payment Notifications
// =====================================

const ipn = rateLimit({
  windowMs: ONE_MINUTE,

  limit: 300,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  handler:
    handleRateLimit,
});

// =====================================
// Export Payment Rate Limiters
// =====================================

export const PaymentRateLimit = {
  initiation,

  customerQueries,

  adminQueries,

  browserCallbacks,

  ipn,
};
