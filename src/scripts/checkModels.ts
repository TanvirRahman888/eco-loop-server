import mongoose from "mongoose";
import assert from "node:assert/strict";

import connectDB from "../config/db.js";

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
    await connectDB();

    console.log("\nChecking EcoLoop models...\n");

    // =====================================
    // Initialize All Models
    // =====================================

    await WasteCategory.init();
    console.log("✓ WasteCategory model initialized");

    await ServiceArea.init();
    console.log("✓ ServiceArea model initialized");

    await RecyclingCenter.init();
    console.log("✓ RecyclingCenter model initialized");

    await CollectionRequest.init();
    console.log("✓ CollectionRequest model initialized");

    await Payment.init();
    console.log("✓ Payment model initialized");

    await Notification.init();
    console.log("✓ Notification model initialized");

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

    console.log("✓ Valid category accepted");

    const invalidCategory = new WasteCategory({
      ...validCategory.toObject(),
      pricePerKg: -10,
    });

    await expectValidationError(
      invalidCategory,
      "pricePerKg"
    );

    console.log("✓ Negative category price rejected");

    assert.equal(validCategory.isActive, true);

    console.log("✓ Category is active by default");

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

    console.log("✓ Valid service area accepted");

    assert.equal(validArea.isActive, true);

    console.log("✓ Service area active by default");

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

    console.log("✓ Missing city rejected");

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

    console.log("✓ Valid recycling center accepted");

    assert.equal(validCenter.isActive, true);

    console.log("✓ Recycling center active by default");

    const invalidCenter = new RecyclingCenter({
      name: "Invalid Recycling Center",
      city: "Dhaka",
      createdBy: "test-admin",
    });

    await expectValidationError(
      invalidCenter,
      "address"
    );

    console.log("✓ Missing address rejected");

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

    console.log("✓ Valid collection request accepted");

    // Default request status

    assert.equal(
      validRequest.status,
      REQUEST_STATUS.REQUESTED
    );

    console.log("✓ Default request status is REQUESTED");

    // Default payment status

    assert.equal(
      validRequest.paymentStatus,
      PAYMENT_STATUS.UNPAID
    );

    console.log("✓ Default payment status is UNPAID");

    // Default processing status

    assert.equal(
      validRequest.processingStatus,
      PROCESSING_STATUS.PENDING
    );

    console.log("✓ Default processing status is PENDING");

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

    console.log("✓ Empty waste items rejected");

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

    console.log("✓ Duplicate waste categories rejected");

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

    console.log("✓ Negative estimated weight rejected");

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

    console.log("✓ Invalid request status rejected");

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

    console.log("✓ Invalid pickup time slot rejected");

    // =====================================
    // 5. Payment Validation
    // =====================================

    console.log("\nTesting Payment...\n");

    const validPayment = new Payment({
      requestId: validRequest._id,

      requestNumber: validRequest.requestNumber,

      customerId: validRequest.customerId,

      amount: 150,

      amountInMinorUnits: 15000,
    });

    await validPayment.validate();

    console.log("✓ Valid payment accepted");

    // Default payment status

    assert.equal(
      validPayment.status,
      PAYMENT_STATUS.PENDING
    );

    console.log("✓ Default payment status is PENDING");

    // Default verification status

    assert.equal(
      validPayment.isVerified,
      false
    );

    console.log("✓ Payment is unverified by default");

    // Default currency

    assert.equal(
      validPayment.currency,
      "BDT"
    );

    console.log("✓ Default payment currency is BDT");

    // Negative payment amount

    const invalidPayment = new Payment({
      ...validPayment.toObject(),

      amount: -150,

      amountInMinorUnits: -15000,
    });

    await expectValidationError(
      invalidPayment,
      "amount"
    );

    console.log("✓ Negative payment amount rejected");

    // Incorrect minor units

    const invalidMinorUnits = new Payment({
      ...validPayment.toObject(),

      amountInMinorUnits: 100,
    });

    await expectValidationError(
      invalidMinorUnits,
      "amountInMinorUnits"
    );

    console.log("✓ Incorrect minor unit amount rejected");

    // Invalid payment attempt status

    const unpaidAttempt = new Payment({
      ...validPayment.toObject(),

      status: PAYMENT_STATUS.UNPAID,
    });

    await expectValidationError(
      unpaidAttempt,
      "status"
    );

    console.log("✓ UNPAID payment attempt rejected");

    // Unverified successful payment

    const unverifiedPayment = new Payment({
      ...validPayment.toObject(),

      status: PAYMENT_STATUS.PAID,
    });

    await expectValidationError(
      unverifiedPayment,
      "isVerified"
    );

    console.log("✓ Unverified successful payment rejected");

    // Verified successful payment document

    const verifiedPayment = new Payment({
      ...validPayment.toObject(),

      status: PAYMENT_STATUS.PAID,

      transactionId: "TEST-TRANSACTION-001",

      stripeSessionId: "cs_test_example",

      stripePaymentIntentId: "pi_test_example",

      isVerified: true,

      verifiedAt: new Date(),

      paidAt: new Date(),
    });

    await verifiedPayment.validate();

    console.log("✓ Verified payment document accepted");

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

    console.log("✓ Valid notification accepted");

    // Default unread status

    assert.equal(
      validNotification.isRead,
      false
    );

    console.log("✓ Notification is unread by default");

    // Default read timestamp

    assert.equal(
      validNotification.readAt,
      null
    );

    console.log("✓ Default read timestamp is null");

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

    console.log("✓ Missing notification title rejected");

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

    console.log("✓ Invalid notification type rejected");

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

    console.log("✓ Notification read state accepted");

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
    console.log("✓ All six models initialized");
    console.log("✓ All model validation checks passed");
    console.log("✓ Database indexes retrieved");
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