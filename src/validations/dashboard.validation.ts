import { z } from "zod";

// =====================================
// Dashboard Query Constants
// =====================================

const DEFAULT_RECENT_LIMIT = 5;

const MAX_RECENT_LIMIT = 20;

// =====================================
// Dashboard Recent Request Limit
// =====================================

const recentLimitSchema = z
  .string()
  .regex(
    /^[1-9]\d*$/,
    "Recent limit must be a positive integer"
  )
  .transform((value) => Number(value))
  .pipe(
    z
      .number()
      .int()
      .min(1)
      .max(MAX_RECENT_LIMIT)
  )
  .default(DEFAULT_RECENT_LIMIT);

// =====================================
// Dashboard Query Validation
// =====================================

const dashboardQuerySchema = z.strictObject({
  recentLimit: recentLimitSchema,
});

// =====================================
// Dashboard Query Type
// =====================================

export type DashboardQuery = z.infer<
  typeof dashboardQuerySchema
>;

// =====================================
// Export Dashboard Validation
// =====================================

export const DashboardValidation = {
  dashboardQuerySchema,
};