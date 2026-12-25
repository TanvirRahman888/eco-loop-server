import { z } from "zod";

// =====================================
// Recycling Validation Configuration
// =====================================

const MAX_RECYCLING_ITEMS = 50;

const MAX_WEIGHT_PER_ITEM = 10000;

const MAX_NOTES_LENGTH = 1000;

// =====================================
// MongoDB ObjectId Validation
// =====================================

const objectIdSchema = z
  .string()
  .trim()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid MongoDB ObjectId"
  )
  .transform(
    (value) => value.toLowerCase()
  );

// =====================================
// Weight Precision Validation
// =====================================

const hasValidWeightPrecision = (
  value: number
): boolean => {
  const scaledValue = value * 100;

  return (
    Math.abs(
      scaledValue - Math.round(scaledValue)
    ) < 1e-7
  );
};

// =====================================
// Recycling Weight Validation
// =====================================

const weightSchema = z
  .number()
  .finite()
  .min(
    0,
    "Weight cannot be negative"
  )
  .max(
    MAX_WEIGHT_PER_ITEM,
    `Weight cannot exceed ${MAX_WEIGHT_PER_ITEM} kg`
  )
  .refine(
    hasValidWeightPrecision,
    "Weight cannot contain more than two decimal places"
  );

// =====================================
// Recycling Notes Validation
// =====================================

const notesSchema = z
  .string()
  .trim()
  .max(MAX_NOTES_LENGTH)
  .default("");

// =====================================
// Individual Recycling Item Validation
// =====================================

const recyclingItemSchema = z
  .strictObject({
    itemId: objectIdSchema,

    recyclableWeight: weightSchema,

    nonRecyclableWeight: weightSchema,

    recyclingCenterId:
      objectIdSchema
        .nullable()
        .optional(),

    notes: notesSchema,
  })
  .superRefine((item, context) => {
    if (
      item.recyclableWeight > 0 &&
      !item.recyclingCenterId
    ) {
      context.addIssue({
        code: "custom",

        path: ["recyclingCenterId"],

        message:
          "Recycling center is required for recyclable waste",
      });
    }

    if (
      item.recyclableWeight === 0 &&
      item.recyclingCenterId
    ) {
      context.addIssue({
        code: "custom",

        path: ["recyclingCenterId"],

        message:
          "Recycling center must not be provided when recyclable weight is zero",
      });
    }
  });

// =====================================
// Process Collection Request Validation
// =====================================

const processRecyclingSchema = z
  .strictObject({
    items: z
      .array(recyclingItemSchema)
      .min(
        1,
        "At least one waste item is required"
      )
      .max(MAX_RECYCLING_ITEMS),
  })
  .superRefine((payload, context) => {
    const itemIds = new Set<string>();

    payload.items.forEach(
      (item, index) => {
        if (itemIds.has(item.itemId)) {
          context.addIssue({
            code: "custom",

            path: [
              "items",
              index,
              "itemId",
            ],

            message:
              "Duplicate waste item ID",
          });
        }

        itemIds.add(item.itemId);
      }
    );
  });

// =====================================
// Complete Collection Request Validation
// =====================================

const completeCollectionRequestSchema =
  z.strictObject({
    notes: notesSchema,
  });

// =====================================
// Validation Input Types
// =====================================

export type ProcessRecyclingItemInput =
  z.infer<typeof recyclingItemSchema>;

export type ProcessRecyclingInput =
  z.infer<typeof processRecyclingSchema>;

export type CompleteCollectionRequestInput =
  z.infer<
    typeof completeCollectionRequestSchema
  >;

// =====================================
// Export Recycling Validations
// =====================================

export const RecyclingValidation = {
  objectIdSchema,

  recyclingItemSchema,

  processRecyclingSchema,

  completeCollectionRequestSchema,
};