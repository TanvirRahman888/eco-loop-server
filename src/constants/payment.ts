
import {
  PAYMENT_STATUS,
} from "./statuses.js";

// =====================================
// Supported Payment Gateways
// =====================================

export const PAYMENT_GATEWAY = {
  SSLCOMMERZ: "sslcommerz",
} as const;

export type PaymentGateway =
  (typeof PAYMENT_GATEWAY)[keyof typeof PAYMENT_GATEWAY];

export const PAYMENT_GATEWAY_VALUES =
  Object.values(PAYMENT_GATEWAY);

// =====================================
// Supported Payment Currency
// =====================================

export const PAYMENT_CURRENCY = {
  BDT: "BDT",
} as const;

export type PaymentCurrency =
  (typeof PAYMENT_CURRENCY)[keyof typeof PAYMENT_CURRENCY];

export const PAYMENT_CURRENCY_VALUES =
  Object.values(PAYMENT_CURRENCY);

// =====================================
// Payment Attempt Status
// =====================================

export const PAYMENT_ATTEMPT_STATUS = {
  PENDING: PAYMENT_STATUS.PENDING,

  PAID: PAYMENT_STATUS.PAID,

  FAILED: PAYMENT_STATUS.FAILED,
} as const;

export type PaymentAttemptStatus =
  (typeof PAYMENT_ATTEMPT_STATUS)[keyof typeof PAYMENT_ATTEMPT_STATUS];

export const PAYMENT_ATTEMPT_STATUS_VALUES =
  Object.values(PAYMENT_ATTEMPT_STATUS);

// =====================================
// Payment Method Defaults
// =====================================

export const DEFAULT_PAYMENT_METHOD =
  "unknown";

// =====================================
// Payment Failure Reasons
// =====================================

export const PAYMENT_FAILURE_REASON = {
  GATEWAY_INITIATION_FAILED:
    "GATEWAY_INITIATION_FAILED",

  PAYMENT_FAILED:
    "PAYMENT_FAILED",

  PAYMENT_CANCELLED:
    "PAYMENT_CANCELLED",

  VERIFICATION_FAILED:
    "VERIFICATION_FAILED",

  AMOUNT_MISMATCH:
    "AMOUNT_MISMATCH",

  CURRENCY_MISMATCH:
    "CURRENCY_MISMATCH",

  TRANSACTION_MISMATCH:
    "TRANSACTION_MISMATCH",

  RISK_DETECTED:
    "RISK_DETECTED",
} as const;

export type PaymentFailureReason =
  (typeof PAYMENT_FAILURE_REASON)[keyof typeof PAYMENT_FAILURE_REASON];
