import { Schema, model } from "mongoose";

import {
  PAYMENT_STATUS,
} from "../constants/statuses.js";

import type {
  IPayment,
  PaymentAttemptStatus,
} from "../interfaces/payment.interface.js";

const paymentAttemptStatuses: PaymentAttemptStatus[] = [
  PAYMENT_STATUS.PENDING,
  PAYMENT_STATUS.PAID,
  PAYMENT_STATUS.FAILED,
];

const paymentSchema = new Schema<IPayment>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: "CollectionRequest",
      required: [true, "Collection request ID is required"],
    },

    requestNumber: {
      type: String,
      required: [true, "Request number is required"],
      trim: true,
      uppercase: true,
    },

    customerId: {
      type: String,
      required: [true, "Customer ID is required"],
    },

    amount: {
      type: Number,
      required: [true, "Payment amount is required"],
      min: [0, "Payment amount cannot be negative"],

      validate: {
        validator: Number.isFinite,
        message: "Payment amount must be finite",
      },
    },

    amountInMinorUnits: {
      type: Number,
      required: [true, "Minor unit amount is required"],
      min: 0,

      validate: {
        validator: Number.isSafeInteger,
        message: "Minor unit amount must be a safe integer",
      },
    },

    currency: {
      type: String,
      default: "BDT",
      uppercase: true,
      trim: true,
      immutable: true,
      enum: ["BDT"],
    },

    gateway: {
      type: String,
      enum: ["stripe"],
      default: "stripe",
    },

    paymentMethod: {
      type: String,
      trim: true,
      default: "card",
    },

    transactionId: {
      type: String,
      trim: true,
      default: null,
    },

    stripeSessionId: {
      type: String,
      trim: true,
      default: null,
    },

    stripePaymentIntentId: {
      type: String,
      trim: true,
      default: null,
    },

    status: {
      type: String,
      enum: paymentAttemptStatuses,
      default: PAYMENT_STATUS.PENDING,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    failureReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
  },

  {
    timestamps: true,
    collection: "payments",
    versionKey: false,
  }
);

// =====================================
// Document-level payment validation
// =====================================

paymentSchema.pre("validate", function () {
  const expectedMinorUnits = Math.round(
    this.amount * 100
  );

  if (
    Number.isFinite(this.amount) &&
    this.amountInMinorUnits !== expectedMinorUnits
  ) {
    this.invalidate(
      "amountInMinorUnits",
      "Minor unit amount does not match payment amount"
    );
  }

  if (this.status === PAYMENT_STATUS.PAID) {
    if (!this.isVerified) {
      this.invalidate(
        "isVerified",
        "Successful payments must be verified"
      );
    }

    if (!this.transactionId) {
      this.invalidate(
        "transactionId",
        "Successful payments require a transaction ID"
      );
    }

    if (!this.verifiedAt) {
      this.invalidate(
        "verifiedAt",
        "Verification date is required"
      );
    }

    if (!this.paidAt) {
      this.invalidate(
        "paidAt",
        "Payment date is required"
      );
    }
  }
});

// =====================================
// Database Indexes
// =====================================

// Prevent multiple successful payment records
paymentSchema.index(
  {
    requestId: 1,
  },
  {
    name: "unique_paid_payment_per_request",

    unique: true,

    partialFilterExpression: {
      status: PAYMENT_STATUS.PAID,
    },
  }
);

// Prevent multiple pending payment attempts
paymentSchema.index(
  {
    requestId: 1,
  },
  {
    name: "unique_pending_payment_per_request",

    unique: true,

    partialFilterExpression: {
      status: PAYMENT_STATUS.PENDING,
    },
  }
);

// Prevent duplicate transaction references
paymentSchema.index(
  {
    transactionId: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      transactionId: {
        $type: "string",
      },
    },
  }
);

// Prevent duplicate Stripe Checkout sessions
paymentSchema.index(
  {
    stripeSessionId: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      stripeSessionId: {
        $type: "string",
      },
    },
  }
);

// Prevent duplicate Stripe payment intents
paymentSchema.index(
  {
    stripePaymentIntentId: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      stripePaymentIntentId: {
        $type: "string",
      },
    },
  }
);

// Customer payment history
paymentSchema.index({
  customerId: 1,
  createdAt: -1,
});

// Collection request payment history
paymentSchema.index({
  requestId: 1,
  createdAt: -1,
});

// Admin revenue analytics
paymentSchema.index({
  status: 1,
  paidAt: 1,
});

// =====================================
// Export Model
// =====================================

const Payment = model<IPayment>(
  "Payment",
  paymentSchema
);

export default Payment;