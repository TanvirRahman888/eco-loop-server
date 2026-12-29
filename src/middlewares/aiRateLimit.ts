
import {
  rateLimit,
  ipKeyGenerator,
} from "express-rate-limit";

import type {
  Request,
  RequestHandler,
} from "express";

import {
  AI_CONFIG,
} from "../constants/ai.js";

// =====================================
// Resolve Authenticated Rate Limit Key
// =====================================

const getAuthenticatedKey = (
  req: Request,
): string => {
  if (req.user?.userId) {
    return `user:${req.user.userId}`;
  }

  return `ip:${ipKeyGenerator(
    req.ip ??
      req.socket.remoteAddress ??
      "unknown",
  )}`;
};

// =====================================
// AI Rate Limit Response
// =====================================

const handleRateLimit: RequestHandler = (
  _req,
  res,
) => {
  res.setHeader(
    "Cache-Control",
    "no-store",
  );

  res.status(429).json({
    success: false,

    message:
      "Too many AI chat requests. Please try again later.",
  });
};

// =====================================
// Customer AI Chat Rate Limiter
// =====================================

const chat = rateLimit({
  windowMs:
    AI_CONFIG.RATE_LIMIT_WINDOW_MS,

  limit:
    AI_CONFIG.RATE_LIMIT_MAX_REQUESTS,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  keyGenerator:
    getAuthenticatedKey,

  handler:
    handleRateLimit,
});

// =====================================
// Export AI Rate Limiter
// =====================================

export const AIRateLimit = {
  chat,
};
