import { z } from "zod";

// =====================================
// MongoDB ObjectId Validation
// =====================================

const objectIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid MongoDB ObjectId"
  )
  .transform((value) => value.toLowerCase());

// =====================================
// Accepted Categories Validation
// =====================================

const acceptedCategoriesSchema = z
  .array(objectIdSchema)
  .refine(
    (categories) =>
      new Set(categories).size === categories.length,
    {
      message: "Accepted categories cannot contain duplicate IDs",
    }
  );

// =====================================
// Recycling Center Fields
// =====================================

const recyclingCenterFields = z.object({
  name: z
    .string()
    .trim()
    .min(
      2,
      "Recycling center name must contain at least 2 characters"
    )
    .max(
      150,
      "Recycling center name cannot exceed 150 characters"
    ),

  address: z
    .string()
    .trim()
    .min(1, "Address is required")
    .max(
      500,
      "Address cannot exceed 500 characters"
    ),

  city: z
    .string()
    .trim()
    .min(
      2,
      "City or district must contain at least 2 characters"
    )
    .max(
      100,
      "City or district cannot exceed 100 characters"
    ),

  phone: z
    .string()
    .trim()
    .max(
      30,
      "Phone number cannot exceed 30 characters"
    )
    .refine(
      (value) =>
        value === "" ||
        (
          /^\+?[0-9\s().-]+$/.test(value) &&
          /\d/.test(value)
        ),
      {
        message: "Invalid phone number format",
      }
    ),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(
      254,
      "Email cannot exceed 254 characters"
    )
    .refine(
      (value) =>
        value === "" ||
        z.email().safeParse(value).success,
      {
        message: "Invalid email address",
      }
    ),

  description: z
    .string()
    .trim()
    .max(
      1000,
      "Description cannot exceed 1000 characters"
    ),

  acceptedCategories: acceptedCategoriesSchema,

  isActive: z.boolean(),
});

// =====================================
// Create Recycling Center Validation
// =====================================

const createRecyclingCenterSchema =
  recyclingCenterFields
    .extend({
      phone: recyclingCenterFields.shape.phone
        .default(""),

      email: recyclingCenterFields.shape.email
        .default(""),

      description:
        recyclingCenterFields.shape.description
          .default(""),

      acceptedCategories:
        acceptedCategoriesSchema.default([]),

      isActive: z.boolean().default(true),
    })
    .strict();

// =====================================
// Update Recycling Center Validation
// =====================================

const updateRecyclingCenterSchema =
  recyclingCenterFields
    .partial()
    .strict()
    .refine(
      (data) =>
        Object.values(data).some(
          (value) => value !== undefined
        ),
      {
        message: "At least one field must be provided",
      }
    );

// =====================================
// Recycling Center ID Validation
// =====================================

const recyclingCenterIdSchema = z
  .object({
    id: z
      .string()
      .regex(
        /^[a-fA-F0-9]{24}$/,
        "Invalid recycling center ID"
      )
      .transform((value) => value.toLowerCase()),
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
// Base Recycling Center Query Fields
// =====================================

const recyclingCenterQueryFields = z
  .object({
    search: z
      .string()
      .trim()
      .max(
        100,
        "Search cannot exceed 100 characters"
      )
      .optional(),

    city: z
      .string()
      .trim()
      .min(
        2,
        "City must contain at least 2 characters"
      )
      .max(
        100,
        "City cannot exceed 100 characters"
      )
      .optional(),

    categoryId: z
      .string()
      .regex(
        /^[a-fA-F0-9]{24}$/,
        "Invalid waste category ID"
      )
      .transform((value) => value.toLowerCase())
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
// Pagination Offset Safety
// =====================================

const isSafePagination = (data: {
  page: number;
  limit: number;
}): boolean => {
  return Number.isSafeInteger(
    (data.page - 1) * data.limit
  );
};

// =====================================
// Active Recycling Center Query Validation
// =====================================

const activeRecyclingCenterQuerySchema =
  recyclingCenterQueryFields.refine(
    isSafePagination,
    {
      message: "Pagination offset is too large",
      path: ["page"],
    }
  );

// =====================================
// Admin Recycling Center Query Validation
// =====================================

const adminRecyclingCenterQuerySchema =
  recyclingCenterQueryFields
    .extend({
      isActive: z
        .enum(["true", "false"])
        .transform((value) => value === "true")
        .optional(),
    })
    .refine(
      isSafePagination,
      {
        message: "Pagination offset is too large",
        path: ["page"],
      }
    );

// =====================================
// TypeScript Input Types
// =====================================

export type CreateRecyclingCenterInput = z.infer<
  typeof createRecyclingCenterSchema
>;

export type UpdateRecyclingCenterInput = z.infer<
  typeof updateRecyclingCenterSchema
>;

export type ActiveRecyclingCenterQuery = z.infer<
  typeof activeRecyclingCenterQuerySchema
>;

export type AdminRecyclingCenterQuery = z.infer<
  typeof adminRecyclingCenterQuerySchema
>;

// =====================================
// Export Validation Schemas
// =====================================

export const RecyclingCenterValidation = {
  createRecyclingCenterSchema,
  updateRecyclingCenterSchema,
  recyclingCenterIdSchema,
  activeRecyclingCenterQuerySchema,
  adminRecyclingCenterQuerySchema,
};