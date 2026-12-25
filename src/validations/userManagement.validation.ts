
import { z } from "zod";

import {
  USER_ROLE_VALUES,
  ACCOUNT_STATUS_VALUES,
} from "../constants/roles.js";

// =====================================
// Pagination Validation
// =====================================

const positiveInteger = (
  maximum: number,
  defaultValue: number
) =>
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(
      z.number()
        .int()
        .min(1)
        .max(maximum)
    )
    .default(defaultValue);

// =====================================
// User Listing Query
// =====================================

const listUsersQuerySchema = z.strictObject({
  page: positiveInteger(10000, 1),

  limit: positiveInteger(100, 10),

  search: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  role: z
    .enum(USER_ROLE_VALUES)
    .optional(),

  accountStatus: z
    .enum(ACCOUNT_STATUS_VALUES)
    .optional(),

  sortOrder: z
    .enum(["asc", "desc"])
    .default("desc"),
});

// =====================================
// Active Operator Listing Query
// =====================================

const listOperatorsQuerySchema = z.strictObject({
  page: positiveInteger(10000, 1),

  limit: positiveInteger(100, 20),

  search: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  sortOrder: z
    .enum(["asc", "desc"])
    .default("desc"),
});

// =====================================
// User ID Validation
// =====================================

const userIdParamsSchema = z.strictObject({
  id: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/),
});

// =====================================
// Operator Creation Validation
// =====================================

const createOperatorSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2)
    .max(100),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email()),

  password: z
    .string()
    .min(16)
    .max(128),
});

// =====================================
// Account Status Validation
// =====================================

const updateAccountStatusSchema = z.strictObject({
  accountStatus: z.enum(
    ACCOUNT_STATUS_VALUES
  ),
});

// =====================================
// Inferred Query Types
// =====================================

export type ListUsersQuery = z.infer<
  typeof listUsersQuerySchema
>;

export type ListOperatorsQuery = z.infer<
  typeof listOperatorsQuerySchema
>;

// =====================================
// Export Validation Schemas
// =====================================

export const UserManagementValidation = {
  listUsersQuerySchema,

  listOperatorsQuerySchema,

  userIdParamsSchema,

  createOperatorSchema,

  updateAccountStatusSchema,
};
