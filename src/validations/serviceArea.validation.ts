
import { z } from "zod";

// =====================================
// Service Area Fields
// =====================================

const serviceAreaFields = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Area name must contain at least 2 characters")
    .max(100, "Area name cannot exceed 100 characters"),

  city: z
    .string()
    .trim()
    .min(2, "City or district must contain at least 2 characters")
    .max(100, "City or district cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(1000, "Description cannot exceed 1000 characters"),

  isActive: z.boolean(),
});

// =====================================
// Create Service Area Validation
// =====================================

const createServiceAreaSchema = serviceAreaFields
  .extend({
    isActive: z.boolean().default(true),
  })
  .strict();

// =====================================
// Update Service Area Validation
// =====================================

const updateServiceAreaSchema = serviceAreaFields
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one field must be provided",
    }
  );

// =====================================
// Service Area ID Validation
// =====================================

const serviceAreaIdSchema = z
  .object({
    id: z
      .string()
      .regex(
        /^[a-fA-F0-9]{24}$/,
        "Invalid service area ID"
      ),
  })
  .strict();

// =====================================
// Pagination Validation
// =====================================

const pageSchema = z
  .string()
  .regex(
    /^[1-9]\d*$/,
    "Page must be a positive integer"
  )
  .transform(Number)
  .refine(
    Number.isSafeInteger,
    "Invalid page number"
  )
  .optional()
  .transform((value) => value ?? 1);

const limitSchema = z
  .string()
  .regex(
    /^[1-9]\d*$/,
    "Limit must be a positive integer"
  )
  .transform(Number)
  .refine(
    (value) =>
      Number.isSafeInteger(value) &&
      value <= 100,
    "Limit cannot exceed 100"
  )
  .optional()
  .transform((value) => value ?? 10);

// =====================================
// Public Service Area Query Validation
// =====================================

const publicServiceAreaQuerySchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(100, "Search cannot exceed 100 characters")
      .optional(),

    city: z
      .string()
      .trim()
      .min(2, "City must contain at least 2 characters")
      .max(100, "City cannot exceed 100 characters")
      .optional(),

    page: pageSchema,

    limit: limitSchema,

    sortBy: z
      .enum([
        "name",
        "city",
        "createdAt",
        "updatedAt",
      ])
      .default("createdAt"),

    sortOrder: z
      .enum(["asc", "desc"])
      .default("desc"),
  })
  .strict();

// =====================================
// Admin Service Area Query Validation
// =====================================

const adminServiceAreaQuerySchema =
  publicServiceAreaQuerySchema.extend({
    isActive: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
  });

// =====================================
// TypeScript Input Types
// =====================================

export type CreateServiceAreaInput = z.infer<
  typeof createServiceAreaSchema
>;

export type UpdateServiceAreaInput = z.infer<
  typeof updateServiceAreaSchema
>;

export type PublicServiceAreaQuery = z.infer<
  typeof publicServiceAreaQuerySchema
>;

export type AdminServiceAreaQuery = z.infer<
  typeof adminServiceAreaQuerySchema
>;

// =====================================
// Export Validation Schemas
// =====================================

export const ServiceAreaValidation = {
  createServiceAreaSchema,
  updateServiceAreaSchema,
  serviceAreaIdSchema,
  publicServiceAreaQuerySchema,
  adminServiceAreaQuerySchema,
};
