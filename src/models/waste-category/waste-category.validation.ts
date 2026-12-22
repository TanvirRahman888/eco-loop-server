
import { z } from "zod";

// ================================
// Shared field validation
// ================================

const categoryFields = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must contain at least 2 characters")
    .max(100, "Category name cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .min(10, "Description must contain at least 10 characters")
    .max(1000, "Description cannot exceed 1000 characters"),

  imageUrl: z
    .string()
    .trim()
    .url("Category image must be a valid URL")
    .refine(
      (value) => /^https?:\/\//i.test(value),
      "Image URL must use HTTP or HTTPS"
    ),

  pricePerKg: z
    .number()
    .finite("Price must be a finite number")
    .nonnegative("Price per kg cannot be negative"),

  isActive: z.boolean(),
});

// ================================
// Create category validation
// ================================

const createWasteCategorySchema = categoryFields
  .extend({
    isActive: z.boolean().default(true),
  })
  .strict();

// ================================
// Update category validation
// ================================

const updateWasteCategorySchema = categoryFields
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one field must be provided for update",
    }
  );

// ================================
// MongoDB ObjectId validation
// ================================

const wasteCategoryIdSchema = z.object({
  id: z
    .string()
    .regex(/^[a-fA-F0-9]{24}$/, "Invalid waste category ID"),
});

// ================================
// Pagination validation
// ================================

const pageSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "Page must be a positive integer")
  .transform(Number)
  .refine(
    Number.isSafeInteger,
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

// ================================
// Public category query validation
// ================================

const publicCategoryQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),

    page: pageSchema,

    limit: limitSchema,

    sortBy: z
      .enum(["name", "pricePerKg", "createdAt"])
      .default("createdAt"),

    sortOrder: z
      .enum(["asc", "desc"])
      .default("desc"),
  })
  .strict();

// ================================
// Admin category query validation
// ================================

const adminCategoryQuerySchema = publicCategoryQuerySchema
  .extend({
    isActive: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
  })
  .strict();

// ================================
// Inferred TypeScript types
// ================================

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

// ================================
// Export validation schemas
// ================================

export const WasteCategoryValidation = {
  createWasteCategorySchema,
  updateWasteCategorySchema,
  wasteCategoryIdSchema,
  publicCategoryQuerySchema,
  adminCategoryQuerySchema,
};
