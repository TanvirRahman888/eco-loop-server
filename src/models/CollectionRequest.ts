import { Schema, model } from "mongoose";

import {
  REQUEST_STATUS,
  REQUEST_STATUS_VALUES,
  PAYMENT_STATUS,
  PAYMENT_STATUS_VALUES,
  PROCESSING_STATUS,
  PROCESSING_STATUS_VALUES,
} from "../constants/statuses.js";

import {
  PICKUP_TIME_SLOTS,
} from "../constants/timeSlots.js";

import type {
  ICollectionRequest,
  ICustomerSnapshot,
  IOperatorSnapshot,
  IRecyclingInformation,
  IWasteItem,
  IPickupInformation,
  IScheduleInformation,
  ICollectionInformation,
  IPricingInformation,
  IStatusHistory,
} from "../interfaces/collectionRequest.interface.js";

// =====================================
// Numeric validation helper
// =====================================

const finiteNumberValidator = {
  validator: Number.isFinite,
  message: "Value must be a finite number",
};

// =====================================
// Customer Snapshot Schema
// =====================================

const customerSnapshotSchema =
  new Schema<ICustomerSnapshot>(
    {
      name: {
        type: String,
        required: true,
        trim: true,
      },

      email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
      },

      phone: {
        type: String,
        required: true,
        trim: true,
      },
    },
    {
      _id: false,
    }
  );

// =====================================
// Operator Snapshot Schema
// =====================================

const operatorSnapshotSchema =
  new Schema<IOperatorSnapshot>(
    {
      name: {
        type: String,
        default: "",
      },

      email: {
        type: String,
        default: "",
        lowercase: true,
      },

      phone: {
        type: String,
        default: "",
      },
    },
    {
      _id: false,
    }
  );

// =====================================
// Recycling Information Schema
// =====================================

const recyclingSchema =
  new Schema<IRecyclingInformation>(
    {
      recyclableWeight: {
        type: Number,
        min: 0,
        default: 0,
        validate: finiteNumberValidator,
      },

      nonRecyclableWeight: {
        type: Number,
        min: 0,
        default: 0,
        validate: finiteNumberValidator,
      },

      recyclingCenterId: {
        type: Schema.Types.ObjectId,
        ref: "RecyclingCenter",
        default: null,
      },

      recyclingCenterName: {
        type: String,
        default: "",
      },

      notes: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: "",
      },

      status: {
        type: String,
        enum: PROCESSING_STATUS_VALUES,
        default: PROCESSING_STATUS.PENDING,
      },

      processedAt: {
        type: Date,
        default: null,
      },
    },
    {
      _id: false,
    }
  );

// =====================================
// Waste Item Schema
// =====================================

const wasteItemSchema = new Schema<IWasteItem>({
  categoryId: {
    type: Schema.Types.ObjectId,
    ref: "WasteCategory",
    required: true,
  },

  categoryName: {
    type: String,
    required: true,
    trim: true,
  },

  categoryImage: {
    type: String,
    default: "",
  },

  pricePerKg: {
    type: Number,
    required: true,
    min: 0,
    validate: finiteNumberValidator,
  },

  estimatedWeight: {
    type: Number,
    required: true,
    min: 0.01,
    validate: finiteNumberValidator,
  },

  actualWeight: {
    type: Number,
    min: 0,
    default: null,

    validate: {
      validator: (value: number | null) =>
        value === null || Number.isFinite(value),

      message: "Actual weight must be finite",
    },
  },

  description: {
    type: String,
    trim: true,
    maxlength: 1000,
    default: "",
  },

  wasteImage: {
    type: String,
    default: "",
  },

  estimatedFee: {
    type: Number,
    required: true,
    min: 0,
    validate: finiteNumberValidator,
  },

  finalFee: {
    type: Number,
    min: 0,
    default: null,

    validate: {
      validator: (value: number | null) =>
        value === null || Number.isFinite(value),

      message: "Final fee must be finite",
    },
  },

  recycling: {
    type: recyclingSchema,
    default: () => ({}),
  },
});

// =====================================
// Pickup Information Schema
// =====================================

const pickupSchema =
  new Schema<IPickupInformation>(
    {
      address: {
        type: String,
        required: true,
        trim: true,
        maxlength: 500,
      },

      areaId: {
        type: Schema.Types.ObjectId,
        ref: "ServiceArea",
        required: true,
      },

      areaName: {
        type: String,
        required: true,
      },

      city: {
        type: String,
        required: true,
      },

      preferredDate: {
        type: Date,
        required: true,
      },

      preferredTimeSlot: {
        type: String,
        enum: [...PICKUP_TIME_SLOTS],
        required: true,
      },

      instructions: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: "",
      },
    },
    {
      _id: false,
    }
  );

// =====================================
// Schedule Information Schema
// =====================================

const scheduleSchema =
  new Schema<IScheduleInformation>(
    {
      confirmedDate: {
        type: Date,
        default: null,
      },

      confirmedTimeSlot: {
        type: String,
        enum: [...PICKUP_TIME_SLOTS, null],
        default: null,
      },

      scheduledAt: {
        type: Date,
        default: null,
      },
    },
    {
      _id: false,
    }
  );

// =====================================
// Collection Information Schema
// =====================================

const collectionSchema =
  new Schema<ICollectionInformation>(
    {
      collectedAt: {
        type: Date,
        default: null,
      },

      proofImage: {
        type: String,
        default: "",
      },

      notes: {
        type: String,
        trim: true,
        maxlength: 2000,
        default: "",
      },
    },
    {
      _id: false,
    }
  );

// =====================================
// Pricing Information Schema
// =====================================

const pricingSchema =
  new Schema<IPricingInformation>(
    {
      currency: {
        type: String,
        default: "BDT",
        immutable: true,
      },

      totalEstimatedWeight: {
        type: Number,
        required: true,
        min: 0,
        validate: finiteNumberValidator,
      },

      totalActualWeight: {
        type: Number,
        min: 0,
        default: null,

        validate: {
          validator: (value: number | null) =>
            value === null || Number.isFinite(value),

          message: "Actual weight must be finite",
        },
      },

      estimatedFee: {
        type: Number,
        required: true,
        min: 0,
        validate: finiteNumberValidator,
      },

      finalFee: {
        type: Number,
        min: 0,
        default: null,

        validate: {
          validator: (value: number | null) =>
            value === null || Number.isFinite(value),

          message: "Final fee must be finite",
        },
      },
    },
    {
      _id: false,
    }
  );

// =====================================
// Status History Schema
// =====================================

const statusHistorySchema =
  new Schema<IStatusHistory>(
    {
      status: {
        type: String,
        enum: REQUEST_STATUS_VALUES,
        required: true,
      },

      changedBy: {
        type: String,
        default: null,
      },

      note: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: "",
      },

      changedAt: {
        type: Date,
        default: Date.now,
      },
    },
    {
      _id: false,
    }
  );

// =====================================
// Main Collection Request Schema
// =====================================

const collectionRequestSchema =
  new Schema<ICollectionRequest>(
    {
      requestNumber: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        uppercase: true,
      },

      customerId: {
        type: String,
        required: true,
      },

      customer: {
        type: customerSnapshotSchema,
        required: true,
      },

      operatorId: {
        type: String,
        default: null,
      },

      operator: {
        type: operatorSnapshotSchema,
        default: () => ({}),
      },

      items: {
        type: [wasteItemSchema],
        required: true,

        validate: {
          validator: (items: IWasteItem[]) =>
            Array.isArray(items) &&
            items.length > 0 &&
            new Set(
              items.map((item) =>
                String(item.categoryId)
              )
            ).size === items.length,

          message:
            "Select at least one waste category without duplicates",
        },
      },

      pickup: {
        type: pickupSchema,
        required: true,
      },

      schedule: {
        type: scheduleSchema,
        default: () => ({}),
      },

      collection: {
        type: collectionSchema,
        default: () => ({}),
      },

      pricing: {
        type: pricingSchema,
        required: true,
      },

      status: {
        type: String,
        enum: REQUEST_STATUS_VALUES,
        default: REQUEST_STATUS.REQUESTED,
      },

      paymentStatus: {
        type: String,
        enum: PAYMENT_STATUS_VALUES,
        default: PAYMENT_STATUS.UNPAID,
      },

      processingStatus: {
        type: String,
        enum: PROCESSING_STATUS_VALUES,
        default: PROCESSING_STATUS.PENDING,
      },

      approvedBy: {
        type: String,
        default: null,
      },

      approvedAt: {
        type: Date,
        default: null,
      },

      assignedBy: {
        type: String,
        default: null,
      },

      assignedAt: {
        type: Date,
        default: null,
      },

      rejectionReason: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: "",
      },

      rejectedBy: {
        type: String,
        default: null,
      },

      rejectedAt: {
        type: Date,
        default: null,
      },

      cancellationReason: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: "",
      },

      cancelledBy: {
        type: String,
        default: null,
      },

      cancelledAt: {
        type: Date,
        default: null,
      },

      completedAt: {
        type: Date,
        default: null,
      },

      statusHistory: {
        type: [statusHistorySchema],
        default: [],
      },
    },
    {
      timestamps: true,
      collection: "collection_requests",
      versionKey: false,
    }
  );

// =====================================
// Database Indexes
// =====================================

// Customer request history
collectionRequestSchema.index({
  customerId: 1,
  createdAt: -1,
});

// Customer request status filtering
collectionRequestSchema.index({
  customerId: 1,
  status: 1,
});

// Operator assigned requests
collectionRequestSchema.index({
  operatorId: 1,
  status: 1,
  createdAt: -1,
});

// Admin request management
collectionRequestSchema.index({
  status: 1,
  createdAt: -1,
});

// Payment status filtering
collectionRequestSchema.index({
  paymentStatus: 1,
  createdAt: -1,
});

// Area-wise analytics
collectionRequestSchema.index({
  "pickup.areaId": 1,
});

// Category-wise analytics
collectionRequestSchema.index({
  "items.categoryId": 1,
});

// Collection date analytics
collectionRequestSchema.index({
  "collection.collectedAt": 1,
});

// Recycling center analytics
collectionRequestSchema.index({
  "items.recycling.recyclingCenterId": 1,
});

// Recycling processing filters
collectionRequestSchema.index({
  processingStatus: 1,
  status: 1,
});

// =====================================
// Export Model
// =====================================

const CollectionRequest = model<ICollectionRequest>(
  "CollectionRequest",
  collectionRequestSchema
);

export default CollectionRequest;