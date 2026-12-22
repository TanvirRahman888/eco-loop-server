import { z } from "zod";

import {
  REQUEST_STATUS_VALUES,
  PAYMENT_STATUS_VALUES,
  PROCESSING_STATUS_VALUES,
} from "../constants/statuses.js";

import {
  PICKUP_TIME_SLOTS,
} from "../constants/timeSlots.js";

// =====================================
// Validation Configuration
// =====================================

const APPLICATION_TIME_ZONE = "Asia/Dhaka";

const MAX_ADVANCE_BOOKING_DAYS = 90;

const MAX_WASTE_ITEMS = 50;

const MAX_WEIGHT_PER_ITEM = 10000;

const MAX_IMAGE_URL_LENGTH = 2048;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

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
// Better Auth User ID Validation
// =====================================

const userIdSchema = z
  .string()
  .trim()
  .min(1, "User ID is required")
  .max(128, "User ID is too long");

// =====================================
// Customer Contact Phone Validation
// =====================================

const contactPhoneSchema = z
  .string()
  .trim()
  .regex(
    /^(?:\+880|880|0)1[3-9]\d{8}$/,
    "Provide a valid Bangladesh mobile number"
  )
  .transform(
    (value) => `+880${value.slice(-10)}`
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

const estimatedWeightSchema = z
  .number()
  .finite()
  .min(
    0.01,
    "Estimated weight must be at least 0.01 kg"
  )
  .max(
    MAX_WEIGHT_PER_ITEM,
    `Estimated weight cannot exceed ${MAX_WEIGHT_PER_ITEM} kg`
  )
  .refine(
    hasValidWeightPrecision,
    "Weight cannot contain more than two decimal places"
  );

const actualWeightSchema = z
  .number()
  .finite()
  .min(
    0,
    "Actual weight cannot be negative"
  )
  .max(
    MAX_WEIGHT_PER_ITEM,
    `Actual weight cannot exceed ${MAX_WEIGHT_PER_ITEM} kg`
  )
  .refine(
    hasValidWeightPrecision,
    "Weight cannot contain more than two decimal places"
  );

// =====================================
// Image URL Validation
// =====================================

const imageUrlSchema = z
  .string()
  .trim()
  .max(
    MAX_IMAGE_URL_LENGTH,
    "Image URL is too long"
  )
  .refine(
    (value) => {
      if (value === "") {
        return true;
      }

      try {
        const url = new URL(value);

        return (
          url.protocol === "https:" &&
          url.hostname.length > 0 &&
          url.username === "" &&
          url.password === ""
        );
      } catch {
        return false;
      }
    },
    "Image must be a valid HTTPS URL"
  )
  .default("");

// =====================================
// Bangladesh Local Date and Time
// =====================================

const getDhakaDateTime = (
  date: Date
): {
  date: string;
  minutes: number;
} => {
  const parts = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: APPLICATION_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }
  ).formatToParts(date);

  const getPart = (
    type: Intl.DateTimeFormatPartTypes
  ): string =>
    parts.find(
      (part) => part.type === type
    )?.value ?? "";

  const year = getPart("year");
  const month = getPart("month");
  const day = getPart("day");

  const hour = Number(getPart("hour"));
  const minute = Number(getPart("minute"));

  return {
    date: `${year}-${month}-${day}`,
    minutes: hour * 60 + minute,
  };
};

// =====================================
// Calendar Date Validation
// =====================================

const isValidCalendarDate = (
  value: string
): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return (
    date.toISOString().slice(0, 10) === value
  );
};

const pickupDateSchema = z
  .string()
  .trim()
  .refine(
    isValidCalendarDate,
    "Date must be a valid calendar date in YYYY-MM-DD format"
  );

const pickupTimeSlotSchema = z.enum(
  PICKUP_TIME_SLOTS
);

// =====================================
// Pickup Date and Time Eligibility
// =====================================

const getPickupDateError = (
  date: string,
  timeSlot: string
): string | null => {
  if (!isValidCalendarDate(date)) {
    return "Invalid pickup date";
  }

  const now = getDhakaDateTime(
    new Date()
  );

  const todayTimestamp = Date.parse(
    `${now.date}T00:00:00.000Z`
  );

  const selectedTimestamp = Date.parse(
    `${date}T00:00:00.000Z`
  );

  const differenceInDays =
    (selectedTimestamp - todayTimestamp) /
    MILLISECONDS_PER_DAY;

  if (differenceInDays < 0) {
    return "Pickup date cannot be in the past";
  }

  if (
    differenceInDays >
    MAX_ADVANCE_BOOKING_DAYS
  ) {
    return `Pickup cannot be scheduled more than ${MAX_ADVANCE_BOOKING_DAYS} days in advance`;
  }

  if (differenceInDays === 0) {
    const startTime = timeSlot.split("-")[0];

    if (!startTime) {
      return "Invalid pickup time slot";
    }

    const [hour, minute] = startTime
      .split(":")
      .map(Number);

    if (
      hour === undefined ||
      minute === undefined ||
      !Number.isFinite(hour) ||
      !Number.isFinite(minute)
    ) {
      return "Invalid pickup time slot";
    }

    const slotStartMinutes =
      hour * 60 + minute;

    if (slotStartMinutes <= now.minutes) {
      return "Selected pickup time slot has already started";
    }
  }

  return null;
};

// =====================================
// Customer Waste Item Validation
// =====================================

const createWasteItemSchema = z
  .object({
    categoryId: objectIdSchema,

    estimatedWeight: estimatedWeightSchema,

    description: z
      .string()
      .trim()
      .max(
        1000,
        "Waste description cannot exceed 1000 characters"
      )
      .default(""),

    wasteImage: imageUrlSchema,
  })
  .strict();

// =====================================
// Customer Pickup Validation
// =====================================

const pickupInformationSchema = z
  .object({
    address: z
      .string()
      .trim()
      .min(1, "Pickup address is required")
      .max(
        500,
        "Pickup address cannot exceed 500 characters"
      ),

    areaId: objectIdSchema,

    preferredDate: pickupDateSchema,

    preferredTimeSlot: pickupTimeSlotSchema,

    instructions: z
      .string()
      .trim()
      .max(
        1000,
        "Pickup instructions cannot exceed 1000 characters"
      )
      .default(""),
  })
  .strict()
  .superRefine((data, ctx) => {
    const error = getPickupDateError(
      data.preferredDate,
      data.preferredTimeSlot
    );

    if (error) {
      ctx.addIssue({
        code: "custom",
        path: ["preferredDate"],
        message: error,
      });
    }
  });

// =====================================
// Create Collection Request Validation
// =====================================

const createCollectionRequestSchema = z
  .object({
    contactPhone: contactPhoneSchema,

    items: z
      .array(createWasteItemSchema)
      .min(
        1,
        "Select at least one waste category"
      )
      .max(
        MAX_WASTE_ITEMS,
        `Cannot select more than ${MAX_WASTE_ITEMS} waste categories`
      )
      .refine(
        (items) =>
          new Set(
            items.map(
              (item) => item.categoryId
            )
          ).size === items.length,
        "Duplicate waste categories are not allowed"
      ),

    pickup: pickupInformationSchema,
  })
  .strict();

// =====================================
// Collection Request ID Validation
// =====================================

const collectionRequestIdSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

// =====================================
// Pagination Validation
// =====================================

const positiveIntegerQuerySchema = z
  .string()
  .regex(
    /^[1-9]\d*$/,
    "Value must be a positive integer"
  )
  .transform(Number)
  .refine(
    Number.isSafeInteger,
    "Value exceeds the safe integer range"
  );

const pageQuerySchema =
  positiveIntegerQuerySchema.default(1);

const limitQuerySchema =
  positiveIntegerQuerySchema
    .refine(
      (value) => value <= 100,
      "Limit cannot exceed 100"
    )
    .default(10);

// =====================================
// Common Collection Request Query
// =====================================

const baseCollectionRequestQuerySchema = z
  .object({
    search: z
      .string()
      .trim()
      .min(1, "Search cannot be empty")
      .max(
        100,
        "Search cannot exceed 100 characters"
      )
      .optional(),

    status: z
      .enum(REQUEST_STATUS_VALUES)
      .optional(),

    paymentStatus: z
      .enum(PAYMENT_STATUS_VALUES)
      .optional(),

    processingStatus: z
      .enum(PROCESSING_STATUS_VALUES)
      .optional(),

    areaId: objectIdSchema.optional(),

    categoryId: objectIdSchema.optional(),

    page: pageQuerySchema,

    limit: limitQuerySchema,

    sortBy: z
      .enum([
        "createdAt",
        "updatedAt",
        "requestNumber",
        "preferredDate",
        "estimatedFee",
        "finalFee",
      ])
      .default("createdAt"),

    sortOrder: z
      .enum(["asc", "desc"])
      .default("desc"),
  })
  .strict();

// =====================================
// Pagination Offset Protection
// =====================================

const hasSafePaginationOffset = (
  query: {
    page: number;
    limit: number;
  }
): boolean =>
  Number.isSafeInteger(
    (query.page - 1) * query.limit
  );

// =====================================
// Customer Collection Request Query
// =====================================

const customerCollectionRequestQuerySchema =
  baseCollectionRequestQuerySchema.refine(
    hasSafePaginationOffset,
    {
      message:
        "Pagination offset exceeds the safe integer range",
      path: ["page"],
    }
  );

// =====================================
// Admin Collection Request Query
// =====================================

const adminCollectionRequestQuerySchema =
  baseCollectionRequestQuerySchema
    .extend({
      customerId: userIdSchema.optional(),

      operatorId: userIdSchema.optional(),
    })
    .strict()
    .refine(
      hasSafePaginationOffset,
      {
        message:
          "Pagination offset exceeds the safe integer range",
        path: ["page"],
      }
    );

// =====================================
// Operator Collection Request Query
// =====================================

const operatorCollectionRequestQuerySchema =
  baseCollectionRequestQuerySchema.refine(
    hasSafePaginationOffset,
    {
      message:
        "Pagination offset exceeds the safe integer range",
      path: ["page"],
    }
  );

// =====================================
// Cancel Collection Request Validation
// =====================================

const cancelCollectionRequestSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(
        1,
        "Cancellation reason is required"
      )
      .max(
        1000,
        "Cancellation reason cannot exceed 1000 characters"
      ),
  })
  .strict();

// =====================================
// Approve Collection Request Validation
// =====================================

const approveCollectionRequestSchema = z
  .object({
    operatorId: userIdSchema,
  })
  .strict();

// =====================================
// Reject Collection Request Validation
// =====================================

const rejectCollectionRequestSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(
        1,
        "Rejection reason is required"
      )
      .max(
        1000,
        "Rejection reason cannot exceed 1000 characters"
      ),
  })
  .strict();

// =====================================
// Reassign Operator Validation
// =====================================

const reassignOperatorSchema = z
  .object({
    operatorId: userIdSchema,

    reason: z
      .string()
      .trim()
      .min(
        1,
        "Reassignment reason is required"
      )
      .max(
        1000,
        "Reassignment reason cannot exceed 1000 characters"
      ),
  })
  .strict();

// =====================================
// Schedule Collection Request Validation
// =====================================

const scheduleCollectionRequestSchema = z
  .object({
    confirmedDate: pickupDateSchema,

    confirmedTimeSlot: pickupTimeSlotSchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    const error = getPickupDateError(
      data.confirmedDate,
      data.confirmedTimeSlot
    );

    if (error) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmedDate"],
        message: error,
      });
    }
  });

// =====================================
// Actual Waste Item Validation
// =====================================

const actualWasteItemSchema = z
  .object({
    categoryId: objectIdSchema,

    actualWeight: actualWeightSchema,
  })
  .strict();

// =====================================
// Collect Waste Validation
// =====================================

const collectWasteSchema = z
  .object({
    items: z
      .array(actualWasteItemSchema)
      .min(
        1,
        "Provide actual waste collection information"
      )
      .max(
        MAX_WASTE_ITEMS,
        `Cannot submit more than ${MAX_WASTE_ITEMS} waste items`
      )
      .refine(
        (items) =>
          new Set(
            items.map(
              (item) => item.categoryId
            )
          ).size === items.length,
        "Duplicate waste categories are not allowed"
      ),

    proofImage: imageUrlSchema,

    notes: z
      .string()
      .trim()
      .max(
        2000,
        "Collection notes cannot exceed 2000 characters"
      )
      .default(""),
  })
  .strict();

// =====================================
// Confirm Final Fee Validation
// =====================================

const confirmFinalFeeSchema = z
  .object({})
  .strict();

// =====================================
// Inferred Input Types
// =====================================

export type CreateCollectionRequestInput =
  z.infer<
    typeof createCollectionRequestSchema
  >;

export type CustomerCollectionRequestQuery =
  z.infer<
    typeof customerCollectionRequestQuerySchema
  >;

export type AdminCollectionRequestQuery =
  z.infer<
    typeof adminCollectionRequestQuerySchema
  >;

export type OperatorCollectionRequestQuery =
  z.infer<
    typeof operatorCollectionRequestQuerySchema
  >;

export type CancelCollectionRequestInput =
  z.infer<
    typeof cancelCollectionRequestSchema
  >;

export type ApproveCollectionRequestInput =
  z.infer<
    typeof approveCollectionRequestSchema
  >;

export type RejectCollectionRequestInput =
  z.infer<
    typeof rejectCollectionRequestSchema
  >;

export type ReassignOperatorInput =
  z.infer<
    typeof reassignOperatorSchema
  >;

export type ScheduleCollectionRequestInput =
  z.infer<
    typeof scheduleCollectionRequestSchema
  >;

export type CollectWasteInput =
  z.infer<typeof collectWasteSchema>;

export type ConfirmFinalFeeInput =
  z.infer<typeof confirmFinalFeeSchema>;

// =====================================
// Export Validation Schemas
// =====================================

export const CollectionRequestValidation = {
  createCollectionRequestSchema,

  collectionRequestIdSchema,

  customerCollectionRequestQuerySchema,

  adminCollectionRequestQuerySchema,

  operatorCollectionRequestQuerySchema,

  cancelCollectionRequestSchema,

  approveCollectionRequestSchema,

  rejectCollectionRequestSchema,

  reassignOperatorSchema,

  scheduleCollectionRequestSchema,

  collectWasteSchema,

  confirmFinalFeeSchema,
};