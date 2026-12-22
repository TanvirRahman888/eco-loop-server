
import { z } from "zod";

// =====================================
// Shared Category Fields
// =====================================

const categoryFields = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must contain at least 2 characters")
    .max(100, "Category name cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .min(1, "Category description is required")
    .max(2000, "Description cannot exceed 2000 characters"),

  image: z
    .string()
    .trim()
    .url("Category image must be a valid URL")
    .refine(
      (value) => /^https?:\/\//i.test(value),
      "Image URL must use HTTP or HTTPS"
    ),

  imagePublicId: z
    .string()
    .trim()
    .min(1, "Image public ID cannot be empty")
    .nullable(),

  examples: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Waste example cannot be empty")
        .max(200, "Waste example cannot exceed 200 characters")
    )
    .max(30, "A maximum of 30 examples is allowed"),

  pricePerKg: z
    .number()
    .finite("Price must be a finite number")
    .nonnegative("Price per kg cannot be negative"),

  isActive: z.boolean(),
});

// =====================================
// Create Waste Category Validation
// =====================================

const createWasteCategorySchema = categoryFields
  .extend({
    imagePublicId: categoryFields.shape.imagePublicId.default(null),

    examples: categoryFields.shape.examples.default([]),

    isActive: z.boolean().default(true),
  })
  .strict();

// =====================================
// Update Waste Category Validation
// =====================================

const updateWasteCategorySchema = categoryFields
  .partial()
  .strict()
  .refine(
    (data) =>
      Object.values(data).some(
        (value) => value !== undefined
      ),
    {
      message: "At least one field must be provided for update",
    }
  );

// =====================================
// MongoDB ObjectId Validation
// =====================================

const wasteCategoryIdSchema = z.object({
  id: z
    .string()
    .regex(
      /^[a-fA-F0-9]{24}$/,
      "Invalid waste category ID"
    ),
});

// =====================================
// Pagination Validation
// =====================================

const pageSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "Page must be a positive integer")
  .transform(Number)
  .refine(
    (value) =>
      Number.isSafeInteger(value) &&
      value <= 100000,
    "Invalid page number"
  )
  .optional()
  .transform((value) => value ?? 1);

const limitSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "Limit must be a positive integer")
  .transform(Number)
  .refine(
    (value) => value <= 100,
    "Limit cannot exceed 100"
  )
  .optional()
  .transform((value) => value ?? 10);

// =====================================
// Public Category Query Validation
// =====================================

const publicCategoryQuerySchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(100)
      .optional(),

    page: pageSchema,

    limit: limitSchema,

    sortBy: z
      .enum([
        "name",
        "pricePerKg",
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
// Admin Category Query Validation
// =====================================

const adminCategoryQuerySchema =
  publicCategoryQuerySchema
    .extend({
      isActive: z
        .enum(["true", "false"])
        .transform((value) => value === "true")
        .optional(),
    })
    .strict();

// =====================================
// Inferred TypeScript Types
// =====================================

export type CreateWasteCategoryInput = z.infer<
  typeof createWasteCategorySchema
>;

export type UpdateWasteCategoryInput = z.infer<
  typeof updateWasteCategorySchema
>;

export type PublicCategoryQuery = z.infer<
  typeof publicCategoryQuerySchema
>;

export type AdminCategoryQuery = z.infer<
  typeof adminCategoryQuerySchema
>;

// =====================================
// Export Validation Schemas
// =====================================

export const WasteCategoryValidation = {
  createWasteCategorySchema,
  updateWasteCategorySchema,
  wasteCategoryIdSchema,
  publicCategoryQuerySchema,
  adminCategoryQuerySchema,
};
