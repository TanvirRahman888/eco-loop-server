import mongoose from "mongoose";
import assert from "node:assert/strict";

import {
  connectTestDatabase,
  TEST_DATABASES,
} from "../testing/testDatabase.js";

import {
  WasteCategory,
  ServiceArea,
  RecyclingCenter,
  CollectionRequest,
  Payment,
  Notification,
} from "../models/index.js";

import {
  REQUEST_STATUS,
  PAYMENT_STATUS,
  PROCESSING_STATUS,
  NOTIFICATION_TYPE,
} from "../constants/statuses.js";

// =====================================
// Validation Test Helper
// =====================================

const expectValidationError = async (
  document: { validate: () => Promise<void> },
  field: string
): Promise<void> => {
  await assert.rejects(
    () => document.validate(),
    (error: unknown) =>
      error instanceof mongoose.Error.ValidationError &&
      Boolean(error.errors[field])
  );
};

// =====================================
// Main Database Testing Function
// =====================================

const checkModels = async (): Promise<void> => {
  try {
    await connectTestDatabase(
  TEST_DATABASES.GENERAL
);

    console.log("\nChecking EcoLoop models...\n");

    // =====================================
    // Initialize All Models
    // =====================================

    await WasteCategory.init();
    console.log("âœ“ WasteCategory model initialized");

    await ServiceArea.init();
    console.log("âœ“ ServiceArea model initialized");

    await RecyclingCenter.init();
    console.log("âœ“ RecyclingCenter model initialized");

    await CollectionRequest.init();
    console.log("âœ“ CollectionRequest model initialized");

    await Payment.init();
    console.log("âœ“ Payment model initialized");

    await Notification.init();
    console.log("âœ“ Notification model initialized");

    // =====================================
    // 1. Waste Category Validation
    // =====================================

    console.log("\nTesting WasteCategory...\n");

    const validCategory = new WasteCategory({
      name: "Plastic Waste",
      slug: "plastic-waste",

      description:
        "Recyclable household plastic materials.",

      image: "https://example.com/plastic.jpg",

      examples: [
        "Plastic bottles",
        "Plastic containers",
      ],

      pricePerKg: 15,
      createdBy: "test-admin",
    });

    await validCategory.validate();

    console.log("âœ“ Valid category accepted");

    const invalidCategory = new WasteCategory({
      ...validCategory.toObject(),
      pricePerKg: -10,
    });

    await expectValidationError(
      invalidCategory,
      "pricePerKg"
    );

    console.log("âœ“ Negative category price rejected");

    assert.equal(validCategory.isActive, true);

    console.log("âœ“ Category is active by default");

    // =====================================
    // 2. Service Area Validation
    // =====================================

    console.log("\nTesting ServiceArea...\n");

    const validArea = new ServiceArea({
      name: "Dhanmondi",
      city: "Dhaka",

      description:
        "Residential waste collection service.",

      createdBy: "test-admin",
    });

    await validArea.validate();

    console.log("âœ“ Valid service area accepted");

    assert.equal(validArea.isActive, true);

    console.log("âœ“ Service area active by default");

    const invalidArea = new ServiceArea({
      name: "Test Area",

      description:
        "Missing city validation test.",

      createdBy: "test-admin",
    });

    await expectValidationError(
      invalidArea,
      "city"
    );

    console.log("âœ“ Missing city rejected");

    // =====================================
    // 3. Recycling Center Validation
    // =====================================

    console.log("\nTesting RecyclingCenter...\n");

    const validCenter = new RecyclingCenter({
      name: "EcoLoop Test Recycling Center",

      address: "Test Industrial Area",

      city: "Dhaka",

      description:
        "Temporary schema validation test.",

      acceptedCategories: [
        validCategory._id,
      ],

      createdBy: "test-admin",
    });

    await validCenter.validate();

    console.log("âœ“ Valid recycling center accepted");

    assert.equal(validCenter.isActive, true);

    console.log("âœ“ Recycling center active by default");

    const invalidCenter = new RecyclingCenter({
      name: "Invalid Recycling Center",
      city: "Dhaka",
      createdBy: "test-admin",
    });

    await expectValidationError(
      invalidCenter,
      "address"
    );

    console.log("âœ“ Missing address rejected");

    // =====================================
    // 4. Collection Request Validation
    // =====================================

    console.log("\nTesting CollectionRequest...\n");

    const preferredDate = new Date();

    preferredDate.setDate(
      preferredDate.getDate() + 1
    );

    const validRequest = new CollectionRequest({
      requestNumber: "ECO-TEST-001",

      customerId: "test-customer",

      customer: {
        name: "Test Customer",
        email: "customer@example.com",
        phone: "01700000000",
      },

      items: [
        {
          categoryId: validCategory._id,

          categoryName: validCategory.name,

          categoryImage: validCategory.image,

          pricePerKg: validCategory.pricePerKg,

          estimatedWeight: 10,

          estimatedFee: 150,

          description: "Plastic bottles",
        },
      ],

      pickup: {
        address: "Test pickup address",

        areaId: validArea._id,

        areaName: validArea.name,

        city: validArea.city,

        preferredDate,

        preferredTimeSlot: "08:00-10:00",

        instructions: "Call before arriving",
      },

      pricing: {
        totalEstimatedWeight: 10,
        estimatedFee: 150,
      },

      statusHistory: [
        {
          status: REQUEST_STATUS.REQUESTED,

          changedBy: "test-customer",

          note: "Customer submitted a request",
        },
      ],
    });

    await validRequest.validate();

    console.log("âœ“ Valid collection request accepted");

    // Default request status

    assert.equal(
      validRequest.status,
      REQUEST_STATUS.REQUESTED
    );

    console.log("âœ“ Default request status is REQUESTED");

    // Default payment status

    assert.equal(
      validRequest.paymentStatus,
      PAYMENT_STATUS.UNPAID
    );

    console.log("âœ“ Default payment status is UNPAID");

    // Default processing status

    assert.equal(
      validRequest.processingStatus,
      PROCESSING_STATUS.PENDING
    );

    console.log("âœ“ Default processing status is PENDING");

    // Empty waste items

    const requestData = validRequest.toObject();

    const emptyRequest = new CollectionRequest({
      ...requestData,
      items: [],
    });

    await expectValidationError(
      emptyRequest,
      "items"
    );

    console.log("âœ“ Empty waste items rejected");

    // Duplicate waste categories

    const firstItem = requestData.items[0];

    assert.ok(
      firstItem,
      "Test waste item is missing"
    );

    const duplicateRequest = new CollectionRequest({
      ...requestData,

      items: [
        firstItem,
        firstItem,
      ],
    });

    await expectValidationError(
      duplicateRequest,
      "items"
    );

    console.log("âœ“ Duplicate waste categories rejected");

    // Negative estimated weight

    const invalidWeightRequest =
      new CollectionRequest({
        ...requestData,

        items: [
          {
            ...firstItem,
            estimatedWeight: -5,
          },
        ],
      });

    await expectValidationError(
      invalidWeightRequest,
      "items.0.estimatedWeight"
    );

    console.log("âœ“ Negative estimated weight rejected");

    // Invalid request status

    const invalidStatusRequest =
      new CollectionRequest({
        ...requestData,
        status: "INVALID_STATUS",
      });

    await expectValidationError(
      invalidStatusRequest,
      "status"
    );

    console.log("âœ“ Invalid request status rejected");

    // Invalid pickup time slot

    const invalidTimeSlotRequest =
      new CollectionRequest({
        ...requestData,

        pickup: {
          ...requestData.pickup,
          preferredTimeSlot: "INVALID_SLOT",
        },
      });

    await expectValidationError(
      invalidTimeSlotRequest,
      "pickup.preferredTimeSlot"
    );

    console.log("âœ“ Invalid pickup time slot rejected");


// =====================================
// 5. Payment Validation
// =====================================

console.log("\nTesting Payment...\n");

// =====================================
// Test 1: Valid Payment
// =====================================

const validPayment = new Payment({
  requestId: validRequest._id,

  requestNumber: validRequest.requestNumber,

  customerId: validRequest.customerId,

  amount: 150,

  amountInMinorUnits: 15000,

  transactionId: "TEST-TRANSACTION-001",
});

await validPayment.validate();

console.log("âœ“ Valid payment accepted");

// =====================================
// Test 2: Default Payment Status
// =====================================

assert.equal(
  validPayment.status,
  PAYMENT_STATUS.PENDING
);

console.log("âœ“ Default payment status is PENDING");

// =====================================
// Test 3: Default Verification Status
// =====================================

assert.equal(
  validPayment.isVerified,
  false
);

console.log("âœ“ Payment is unverified by default");

// =====================================
// Test 4: Default Currency
// =====================================

assert.equal(
  validPayment.currency,
  "BDT"
);

console.log("âœ“ Default payment currency is BDT");

// =====================================
// Test 5: Default Payment Gateway
// =====================================

assert.equal(
  validPayment.gateway,
  "sslcommerz"
);

console.log("âœ“ Default payment gateway is SSLCOMMERZ");

// =====================================
// Test 6: Default Payment Method
// =====================================

assert.equal(
  validPayment.paymentMethod,
  "unknown"
);

console.log("âœ“ Default payment method is unknown");

// =====================================
// Test 7: Missing Transaction ID
// =====================================

const missingTransactionPayment = new Payment({
  ...validPayment.toObject(),

  transactionId: undefined,
});

await expectValidationError(
  missingTransactionPayment,
  "transactionId"
);

console.log("âœ“ Missing transaction ID rejected");

// =====================================
// Test 8: Negative Payment Amount
// =====================================

const invalidPayment = new Payment({
  ...validPayment.toObject(),

  amount: -150,

  amountInMinorUnits: -15000,
});

await expectValidationError(
  invalidPayment,
  "amount"
);

console.log("âœ“ Negative payment amount rejected");

// =====================================
// Test 9: Zero Payment Amount
// =====================================

const zeroPayment = new Payment({
  ...validPayment.toObject(),

  amount: 0,

  amountInMinorUnits: 0,
});

await expectValidationError(
  zeroPayment,
  "amount"
);

console.log("âœ“ Zero payment amount rejected");

// =====================================
// Test 10: Incorrect Minor Units
// =====================================

const invalidMinorUnits = new Payment({
  ...validPayment.toObject(),

  amountInMinorUnits: 100,
});

await expectValidationError(
  invalidMinorUnits,
  "amountInMinorUnits"
);

console.log("âœ“ Incorrect minor unit amount rejected");

// =====================================
// Test 11: Invalid Monetary Precision
// =====================================

const invalidPrecisionPayment = new Payment({
  ...validPayment.toObject(),

  amount: 150.001,

  amountInMinorUnits: 15000,
});

await expectValidationError(
  invalidPrecisionPayment,
  "amountInMinorUnits"
);

console.log("âœ“ Invalid monetary precision rejected");

// =====================================
// Test 12: Invalid Currency
// =====================================

const invalidCurrencyPayment = new Payment({
  ...validPayment.toObject(),

  currency: "USD",
});

await expectValidationError(
  invalidCurrencyPayment,
  "currency"
);

console.log("âœ“ Unsupported currency rejected");

// =====================================
// Test 13: Invalid Payment Gateway
// =====================================

const invalidGatewayPayment = new Payment({
  ...validPayment.toObject(),

  gateway: "unsupported-gateway",
});

await expectValidationError(
  invalidGatewayPayment,
  "gateway"
);

console.log("âœ“ Unsupported payment gateway rejected");

// =====================================
// Test 14: Invalid Payment Attempt Status
// =====================================

const unpaidAttempt = new Payment({
  ...validPayment.toObject(),

  status: PAYMENT_STATUS.UNPAID,
});

await expectValidationError(
  unpaidAttempt,
  "status"
);

console.log("âœ“ UNPAID payment attempt rejected");

// =====================================
// Test 15: Unverified Successful Payment
// =====================================

const unverifiedPayment = new Payment({
  ...validPayment.toObject(),

  status: PAYMENT_STATUS.PAID,
});

await expectValidationError(
  unverifiedPayment,
  "isVerified"
);

console.log("âœ“ Unverified successful payment rejected");

// =====================================
// Test 16: Missing Gateway Validation ID
// =====================================

const missingValidationPayment = new Payment({
  ...validPayment.toObject(),

  status: PAYMENT_STATUS.PAID,

  isVerified: true,

  verifiedAt: new Date(),

  paidAt: new Date(),
});

await expectValidationError(
  missingValidationPayment,
  "sslValidationId"
);

console.log("âœ“ Missing gateway validation ID rejected");

// =====================================
// Test 17: Verified Pending Payment
// =====================================

const verifiedPendingPayment = new Payment({
  ...validPayment.toObject(),

  isVerified: true,

  verifiedAt: new Date(),
});

await expectValidationError(
  verifiedPendingPayment,
  "isVerified"
);

console.log("âœ“ Verified pending payment rejected");

// =====================================
// Test 18: Missing Failure Timestamp
// =====================================

const missingFailureTimestamp = new Payment({
  ...validPayment.toObject(),

  status: PAYMENT_STATUS.FAILED,

  failureReason: "Simulated failure",
});

await expectValidationError(
  missingFailureTimestamp,
  "failedAt"
);

console.log("âœ“ Missing failure timestamp rejected");

// =====================================
// Test 19: Missing Failure Reason
// =====================================

const missingFailureReason = new Payment({
  ...validPayment.toObject(),

  status: PAYMENT_STATUS.FAILED,

  failedAt: new Date(),
});

await expectValidationError(
  missingFailureReason,
  "failureReason"
);

console.log("âœ“ Missing failure reason rejected");

// =====================================
// Test 20: Valid Failed Payment
// =====================================

const failedPayment = new Payment({
  ...validPayment.toObject(),

  transactionId: "TEST-FAILED-001",

  status: PAYMENT_STATUS.FAILED,

  failedAt: new Date(),

  failureReason: "Simulated payment failure",
});

await failedPayment.validate();

console.log("âœ“ Valid failed payment accepted");

// =====================================
// Test 21: Valid Cancelled Payment
// =====================================

const cancelledPayment = new Payment({
  ...validPayment.toObject(),

  transactionId: "TEST-CANCELLED-001",

  status: PAYMENT_STATUS.FAILED,

  failedAt: new Date(),

  cancelledAt: new Date(),

  failureReason: "PAYMENT_CANCELLED",
});

await cancelledPayment.validate();

console.log("âœ“ Valid cancelled payment accepted");

// =====================================
// Test 22: Verified Successful Payment
// =====================================

const verifiedPayment = new Payment({
  ...validPayment.toObject(),

  transactionId: "TEST-VERIFIED-001",

  status: PAYMENT_STATUS.PAID,

  sslSessionKey: "test-session-example",

  sslValidationId: "test-validation-example",

  sslBankTransactionId: "test-bank-example",

  gatewayStatus: "VALID",

  paymentMethod: "TEST",

  riskLevel: "0",

  isVerified: true,

  verifiedAt: new Date(),

  paidAt: new Date(),
});

await verifiedPayment.validate();

console.log("âœ“ Verified payment document accepted");

console.log("âœ“ All payment validation tests passed");


    // =====================================
    // 6. Notification Validation
    // =====================================

    console.log("\nTesting Notification...\n");

    const validNotification = new Notification({
      userId: validRequest.customerId,

      type: NOTIFICATION_TYPE.REQUEST_APPROVED,

      title: "Collection Request Approved",

      message:
        "Your collection request has been approved.",

      requestId: validRequest._id,

      link:
        `/dashboard/customer/requests/${validRequest._id}`,
    });

    await validNotification.validate();

    console.log("âœ“ Valid notification accepted");

    // Default unread status

    assert.equal(
      validNotification.isRead,
      false
    );

    console.log("âœ“ Notification is unread by default");

    // Default read timestamp

    assert.equal(
      validNotification.readAt,
      null
    );

    console.log("âœ“ Default read timestamp is null");

    // Missing notification title

    const invalidNotification = new Notification({
      userId: "test-customer",

      type: NOTIFICATION_TYPE.GENERAL,

      message: "Missing title validation test",
    });

    await expectValidationError(
      invalidNotification,
      "title"
    );

    console.log("âœ“ Missing notification title rejected");

    // Invalid notification type

    const invalidNotificationType = new Notification({
      userId: "test-customer",

      type: "INVALID_NOTIFICATION_TYPE",

      title: "Invalid Type",

      message: "Invalid notification type test",
    });

    await expectValidationError(
      invalidNotificationType,
      "type"
    );

    console.log("âœ“ Invalid notification type rejected");

    // Notification read state

    validNotification.isRead = true;

    validNotification.readAt = new Date();

    await validNotification.validate();

    assert.equal(
      validNotification.isRead,
      true
    );

    assert.ok(
      validNotification.readAt instanceof Date
    );

    console.log("âœ“ Notification read state accepted");

    // =====================================
    // 7. Database Collection Information
    // =====================================

    console.log("\nDatabase collections:\n");

    const models = [
      WasteCategory,
      ServiceArea,
      RecyclingCenter,
      CollectionRequest,
      Payment,
      Notification,
    ];

    for (const currentModel of models) {
      const indexes =
        await currentModel.collection.indexes();

      console.log(
        `${currentModel.modelName}: ${currentModel.collection.name}`
      );

      console.log(
        `Indexes: ${indexes.length}\n`
      );
    }

    // =====================================
    // Final Result
    // =====================================

    console.log("=====================================");
    console.log("âœ“ All six models initialized");
    console.log("âœ“ All model validation checks passed");
    console.log("âœ“ Database indexes retrieved");
    console.log("=====================================");

    console.log("\nAll model checks passed!");
  } catch (error: unknown) {
    console.error("\nModel check failed:", error);

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();

    console.log("MongoDB connection closed");
  }
};

void checkModels();