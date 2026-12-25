import { z } from "zod";

import {
  NOTIFICATION_TYPE_VALUES,
} from "../constants/statuses.js";

// =====================================
// Notification Query Configuration
// =====================================

const DEFAULT_PAGE = 1;

const DEFAULT_LIMIT = 10;

const MAX_PAGE = 10000;

const MAX_LIMIT = 100;

// =====================================
// Notification ID Validation
// =====================================

const notificationIdSchema = z
  .string()
  .trim()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid notification ID"
  );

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
// Notification Type Validation
// =====================================

const notificationTypeSchema = z.enum(
  NOTIFICATION_TYPE_VALUES
);

// =====================================
// Notification Read Status Validation
// =====================================

const isReadSchema = z
  .enum(["true", "false"])
  .transform(
    (value) => value === "true"
  )
  .optional();

// =====================================
// Notification Sort Order
// =====================================

const sortOrderSchema = z
  .enum(["asc", "desc"])
  .default("desc");

// =====================================
// Notification Query Validation
// =====================================

const notificationQuerySchema =
  z.strictObject({
    page: pageSchema,

    limit: limitSchema,

    type:
      notificationTypeSchema.optional(),

    isRead:
      isReadSchema,

    sortOrder:
      sortOrderSchema,
  });

// =====================================
// Notification Validation Types
// =====================================

export type NotificationQuery = z.infer<
  typeof notificationQuerySchema
>;

// =====================================
// Export Notification Validations
// =====================================

export const NotificationValidation = {
  notificationIdSchema,

  notificationQuerySchema,
};