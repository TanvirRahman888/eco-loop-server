
import express from "express";

import type {
  RequestHandler,
} from "express";

// =====================================
// Gateway Callback Security Headers
// =====================================

const setSecurityHeaders: RequestHandler = (
  _req,
  res,
  next
) => {
  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  res.setHeader(
    "Referrer-Policy",
    "no-referrer"
  );

  next();
};

// =====================================
// Validate Gateway Callback Content Type
// =====================================

const requireSupportedContentType:
  RequestHandler = (
    req,
    res,
    next
  ) => {
    const isSupported = req.is([
      "application/x-www-form-urlencoded",
      "application/json",
    ]);

    if (!isSupported) {
      res.status(415).json({
        success: false,

        message:
          "Unsupported payment callback content type",
      });

      return;
    }

    next();
  };

// =====================================
// Gateway Callback Body Parsers
// =====================================

const parseFormBody = express.urlencoded({
  extended: false,

  limit: "32kb",

  parameterLimit: 100,

  inflate: false,
});

const parseJsonBody = express.json({
  limit: "32kb",

  strict: true,

  inflate: false,
});

// =====================================
// Validate Parsed Callback Body
// =====================================

const validateBody: RequestHandler = (
  req,
  res,
  next
) => {
  const body: unknown = req.body;

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    res.status(400).json({
      success: false,

      message:
        "Invalid payment callback payload",
    });

    return;
  }

  const entries =
    Object.entries(body);

  if (
    entries.length === 0 ||
    entries.length > 100
  ) {
    res.status(400).json({
      success: false,

      message:
        "Invalid payment callback payload",
    });

    return;
  }

  // =====================================
  // Reject Nested or Repeated Fields
  // =====================================

  const hasInvalidField = entries.some(
    ([key, value]) =>
      key.length > 100 ||

      key === "__proto__" ||

      key === "constructor" ||

      key === "prototype" ||

      typeof value !== "string"
  );

  if (hasInvalidField) {
    res.status(400).json({
      success: false,

      message:
        "Invalid payment callback fields",
    });

    return;
  }

  next();
};

// =====================================
// Export Gateway Callback Guard
// =====================================

export const PaymentCallbackGuard = {
  setSecurityHeaders,

  requireSupportedContentType,

  parseFormBody,

  parseJsonBody,

  validateBody,
};
