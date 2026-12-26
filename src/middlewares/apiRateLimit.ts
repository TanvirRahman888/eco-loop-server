import { rateLimit } from "express-rate-limit";

import type {
  RequestHandler,
} from "express";

// =====================================
// Rate Limit Window Constants
// =====================================

const ONE_MINUTE = 60 * 1000;

const FIFTEEN_MINUTES =
  15 * ONE_MINUTE;

// =====================================
// Safe Rate Limit Response
// =====================================

const handleRateLimit: RequestHandler = (
  _req,
  res
): void => {
  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  res.status(429).json({
    success: false,

    message:
      "Too many requests. Please try again later.",
  });
};

// =====================================
// General Application API Rate Limit
// =====================================

const general = rateLimit({
  windowMs: ONE_MINUTE,

  limit: 300,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  handler: handleRateLimit,
});

// =====================================
// Authentication Request Rate Limit
// =====================================

const authentication = rateLimit({
  windowMs: FIFTEEN_MINUTES,

  limit: 300,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  handler: handleRateLimit,
});

// =====================================
// Health Endpoint Rate Limit
// =====================================

const health = rateLimit({
  windowMs: ONE_MINUTE,

  limit: 60,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  handler: handleRateLimit,
});

// =====================================
// Export API Rate Limiters
// =====================================

export const ApiRateLimit = {
  general,

  authentication,

  health,
};