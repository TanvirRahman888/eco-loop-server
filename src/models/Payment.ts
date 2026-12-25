
import { Schema, model } from "mongoose";

import {
  PAYMENT_GATEWAY,
  PAYMENT_GATEWAY_VALUES,
  PAYMENT_CURRENCY,
  PAYMENT_CURRENCY_VALUES,
  PAYMENT_ATTEMPT_STATUS,
  PAYMENT_ATTEMPT_STATUS_VALUES,
  DEFAULT_PAYMENT_METHOD,
} from "../constants/payment.js";

import type {
  IPayment,
} from "../interfaces/payment.interface.js";

// =====================================
// Payment Schema
// =====================================

const paymentSchema = new Schema<IPayment>(
  {
    // =====================================
    // Collection Request Reference
    // =====================================

    requestId: {
      type: Schema.Types.ObjectId,
      ref: "CollectionRequest",
      required: [
        true,
        "Collection request ID is required",
      ],
      immutable: true,
    },

    requestNumber: {
      type: String,
      required: [
        true,
        "Request number is required",
      ],
      trim: true,
      immutable: true,
    },

    customerId: {
      type: String,
      required: [
        true,
        "Customer ID is required",
      ],
      trim: true,
      immutable: true,
    },

    // =====================================
    // Payment Amount
    // =====================================

    amount: {
      type: Number,
      required: [
        true,
        "Payment amount is required",
      ],
      min: [
        0.01,
        "Payment amount must be positive",
      ],
      immutable: true,

      validate: {
        validator: (value: number): boolean =>
          Number.isFinite(value),

        message:
          "Payment amount must be a finite number",
      },
    },

    amountInMinorUnits: {
      type: Number,
      required: [
        true,
        "Payment amount in minor units is required",
      ],
      min: [
        1,
        "Payment amount in minor units must be positive",
      ],
      immutable: true,

      validate: {
        validator: (value: number): boolean =>
          Number.isSafeInteger(value),

        message:
          "Payment amount in minor units must be a safe integer",
      },
    },

    currency: {
      type: String,
      enum: PAYMENT_CURRENCY_VALUES,
      default: PAYMENT_CURRENCY.BDT,
      required: true,
      immutable: true,
    },

    // =====================================
    // Payment Gateway
    // =====================================

    gateway: {
      type: String,
      enum: PAYMENT_GATEWAY_VALUES,
      default: PAYMENT_GATEWAY.SSLCOMMERZ,
      required: true,
      immutable: true,
    },

    paymentMethod: {
      type: String,
      trim: true,
      maxlength: 100,
      default: DEFAULT_PAYMENT_METHOD,
    },

    // =====================================
    // Merchant Transaction Reference
    // =====================================

    transactionId: {
      type: String,
      required: [
        true,
        "Transaction ID is required",
      ],
      trim: true,
      maxlength: 100,
      immutable: true,
    },

    // =====================================
    // SSLCOMMERZ References
    // =====================================

    sslSessionKey: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    sslValidationId: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    sslBankTransactionId: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    gatewayPageUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: null,
    },

    // =====================================
    // Gateway Response Information
    // =====================================

    gatewayStatus: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    riskLevel: {
      type: String,
      trim: true,
      maxlength: 50,
      default: null,
    },

    riskTitle: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    // =====================================
    // Payment Status
    // =====================================

    status: {
      type: String,
      enum: PAYMENT_ATTEMPT_STATUS_VALUES,
      default: PAYMENT_ATTEMPT_STATUS.PENDING,
      required: true,
    },

    // =====================================
    // Payment Verification
    // =====================================

    isVerified: {
      type: Boolean,
      default: false,
      required: true,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    // =====================================
    // Payment Outcome
    // =====================================

    paidAt: {
      type: Date,
      default: null,
    },

    failedAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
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
// Payment Document Validation
// =====================================

paymentSchema.pre("validate", function () {
  // Validate monetary precision

  if (
    Number.isFinite(this.amount) &&
    Number.isSafeInteger(
      this.amountInMinorUnits
    )
  ) {
    const scaledAmount =
      this.amount * 100;

    const expectedMinorUnits =
      Math.round(scaledAmount);

    if (
      !Number.isSafeInteger(
        expectedMinorUnits
      ) ||
      Math.abs(
        scaledAmount - expectedMinorUnits
      ) > 1e-7 ||
      expectedMinorUnits !==
        this.amountInMinorUnits
    ) {
      this.invalidate(
        "amountInMinorUnits",
        "Payment amount and minor units do not match"
      );
    }
  }

  // Validate verification consistency

  if (
    this.isVerified &&
    this.status !==
      PAYMENT_ATTEMPT_STATUS.PAID
  ) {
    this.invalidate(
      "isVerified",
      "Only a successful payment can be marked as verified"
    );
  }

  if (
    !this.isVerified &&
    this.verifiedAt
  ) {
    this.invalidate(
      "verifiedAt",
      "An unverified payment cannot have a verification timestamp"
    );
  }

  // Validate successful payment

  if (
    this.status ===
    PAYMENT_ATTEMPT_STATUS.PAID
  ) {
    if (!this.isVerified) {
      this.invalidate(
        "isVerified",
        "Successful payment must be verified"
      );
    }

    if (!this.sslValidationId) {
      this.invalidate(
        "sslValidationId",
        "Gateway validation ID is required for successful payment"
      );
    }

    if (!this.verifiedAt) {
      this.invalidate(
        "verifiedAt",
        "Verification timestamp is required"
      );
    }

    if (!this.paidAt) {
      this.invalidate(
        "paidAt",
        "Payment timestamp is required"
      );
    }

    if (this.failedAt) {
      this.invalidate(
        "failedAt",
        "Successful payment cannot have a failure timestamp"
      );
    }

    if (this.cancelledAt) {
      this.invalidate(
        "cancelledAt",
        "Successful payment cannot have a cancellation timestamp"
      );
    }

    if (this.failureReason) {
      this.invalidate(
        "failureReason",
        "Successful payment cannot have a failure reason"
      );
    }
  }

  // Validate unsuccessful payment

  if (
    this.status !==
      PAYMENT_ATTEMPT_STATUS.PAID &&
    this.paidAt
  ) {
    this.invalidate(
      "paidAt",
      "Only a successful payment can have a payment timestamp"
    );
  }

  // Validate failed payment

  if (
    this.status ===
    PAYMENT_ATTEMPT_STATUS.FAILED
  ) {
    if (!this.failedAt) {
      this.invalidate(
        "failedAt",
        "Failure timestamp is required"
      );
    }

    if (!this.failureReason) {
      this.invalidate(
        "failureReason",
        "Payment failure reason is required"
      );
    }
  }

  // Validate pending payment

  if (
    this.status ===
    PAYMENT_ATTEMPT_STATUS.PENDING
  ) {
    if (this.failedAt) {
      this.invalidate(
        "failedAt",
        "Pending payment cannot have a failure timestamp"
      );
    }

    if (this.cancelledAt) {
      this.invalidate(
        "cancelledAt",
        "Pending payment cannot have a cancellation timestamp"
      );
    }
  }
});

// =====================================
// Prevent Duplicate Active or Paid Payments
// =====================================

paymentSchema.index(
  {
    requestId: 1,
  },
  {
    unique: true,

    name:
      "unique_active_or_paid_payment_per_request",

    partialFilterExpression: {
      status: {
        $in: [
          PAYMENT_ATTEMPT_STATUS.PENDING,
          PAYMENT_ATTEMPT_STATUS.PAID,
        ],
      },
    },
  }
);

// =====================================
// Unique Merchant Transaction ID
// =====================================

paymentSchema.index(
  {
    transactionId: 1,
  },
  {
    unique: true,
    name: "unique_payment_transaction_id",
  }
);

// =====================================
// Unique Gateway Session Reference
// =====================================

paymentSchema.index(
  {
    sslSessionKey: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      sslSessionKey: {
        $type: "string",
      },
    },
  }
);

// =====================================
// Unique Gateway Validation Reference
// =====================================

paymentSchema.index(
  {
    sslValidationId: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      sslValidationId: {
        $type: "string",
      },
    },
  }
);

// =====================================
// Customer Payment History
// =====================================

paymentSchema.index({
  customerId: 1,
  createdAt: -1,
});

// =====================================
// Collection Request Payment History
// =====================================

paymentSchema.index({
  requestId: 1,
  createdAt: -1,
});

// =====================================
// Payment Analytics
// =====================================

paymentSchema.index({
  status: 1,
  paidAt: 1,
});

// =====================================
// Customer Financial Dashboard Analytics
// =====================================

paymentSchema.index({
  customerId: 1,

  status: 1,

  paidAt: 1,
});

// =====================================
// Payment Model
// =====================================

const Payment = model<IPayment>(
  "Payment",
  paymentSchema
);

export default Payment;
