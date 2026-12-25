
import { z } from "zod";

import {
  PAYMENT_ATTEMPT_STATUS_VALUES,
} from "../constants/payment.js";

// =====================================
// Payment Query Configuration
// =====================================

const DEFAULT_PAGE = 1;

const DEFAULT_LIMIT = 10;

const MAX_PAGE = 10000;

const MAX_LIMIT = 100;

// =====================================
// MongoDB ObjectId Validation
// =====================================

const objectIdSchema = z
  .string()
  .trim()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid collection request ID"
  );

// =====================================
// Payment ID Validation
// =====================================

const paymentIdSchema = z
  .string()
  .trim()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid payment ID"
  );

// =====================================
// User ID Validation
// =====================================

const userIdSchema = z
  .string()
  .trim()
  .min(1, "Customer ID is required")
  .max(255);

// =====================================
// Initiate Payment Validation
// =====================================

const initiatePaymentSchema = z.strictObject({
  requestId: objectIdSchema,
});

// =====================================
// Pagination Page Validation
// =====================================

const pageSchema = z
  .string()
  .regex(
    /^[1-9]\d*$/,
    "Page must be a positive integer"
  )
  .transform(Number)
  .pipe(
    z.number()
      .int()
      .min(1)
      .max(MAX_PAGE)
  )
  .default(DEFAULT_PAGE);

// =====================================
// Pagination Limit Validation
// =====================================

const limitSchema = z
  .string()
  .regex(
    /^[1-9]\d*$/,
    "Limit must be a positive integer"
  )
  .transform(Number)
  .pipe(
    z.number()
      .int()
      .min(1)
      .max(MAX_LIMIT)
  )
  .default(DEFAULT_LIMIT);

// =====================================
// Payment Status Validation
// =====================================

const paymentStatusSchema = z.enum(
  PAYMENT_ATTEMPT_STATUS_VALUES
);

// =====================================
// Sort Order Validation
// =====================================

const sortOrderSchema = z
  .enum(["asc", "desc"])
  .default("desc");

// =====================================
// Admin Payment Sort Fields
// =====================================

const adminSortBySchema = z
  .enum([
    "createdAt",
    "updatedAt",
    "paidAt",
    "amount",
    "requestNumber",
    "status",
  ])
  .default("createdAt");

// =====================================
// Payment Search Validation
// =====================================

const searchTermSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .optional();

// =====================================
// Verification Status Validation
// =====================================

const isVerifiedSchema = z
  .enum(["true", "false"])
  .transform(
    (value) => value === "true"
  )
  .optional();

// =====================================
// Payment Date Validation
// =====================================

const paymentDateSchema = z
  .string()
  .trim()
  .regex(
    /^\d{4}-\d{2}-\d{2}$/,
    "Date must use YYYY-MM-DD format"
  )
  .refine(
    (value) => {
      const date = new Date(
        `${value}T00:00:00.000Z`
      );

      if (
        Number.isNaN(date.getTime())
      ) {
        return false;
      }

      return (
        date.toISOString().slice(0, 10) ===
        value
      );
    },
    "Invalid calendar date"
  );

// =====================================
// Customer Payment Query Validation
// =====================================

const customerPaymentQuerySchema =
  z.strictObject({
    page: pageSchema,

    limit: limitSchema,

    status:
      paymentStatusSchema.optional(),

    requestId:
      objectIdSchema.optional(),

    sortOrder:
      sortOrderSchema,
  });

// =====================================
// Admin Payment Query Validation
// =====================================

const adminPaymentQuerySchema =
  z.strictObject({
    page: pageSchema,

    limit: limitSchema,

    searchTerm:
      searchTermSchema,

    status:
      paymentStatusSchema.optional(),

    customerId:
      userIdSchema.optional(),

    requestId:
      objectIdSchema.optional(),

    isVerified:
      isVerifiedSchema,

    startDate:
      paymentDateSchema.optional(),

    endDate:
      paymentDateSchema.optional(),

    sortBy:
      adminSortBySchema,

    sortOrder:
      sortOrderSchema,
  })
  .superRefine((data, ctx) => {
    if (
      data.startDate &&
      data.endDate &&
      data.startDate > data.endDate
    ) {
      ctx.addIssue({
        code: "custom",

        path: ["endDate"],

        message:
          "End date cannot be earlier than start date",
      });
    }
  });

// =====================================
// Payment Validation Types
// =====================================

export type InitiatePaymentInput = z.infer<
  typeof initiatePaymentSchema
>;

export type CustomerPaymentQuery = z.infer<
  typeof customerPaymentQuerySchema
>;

export type AdminPaymentQuery = z.infer<
  typeof adminPaymentQuerySchema
>;

// =====================================
// Export Payment Validations
// =====================================

export const PaymentValidation = {
  initiatePaymentSchema,

  paymentIdSchema,

  customerPaymentQuerySchema,

  adminPaymentQuerySchema,
};
