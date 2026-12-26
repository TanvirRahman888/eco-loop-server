import mongoose from "mongoose";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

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
  NOTIFICATION_TYPE,
} from "../constants/statuses.js";

// Unique identifiers for this test run
const testId = randomUUID();

const testAdminId = `test-admin-${testId}`;
const testCustomerId = `test-customer-${testId}`;

// =====================================
// Duplicate Key Error Helper
// =====================================

const isDuplicateKeyError = (error: unknown): boolean => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};

// =====================================
// Remove Temporary Test Documents
// =====================================

const cleanupTestData = async (): Promise<void> => {
  await Notification.deleteMany({
    userId: testCustomerId,
  });

  await Payment.deleteMany({
    customerId: testCustomerId,
  });

  await CollectionRequest.deleteMany({
    customerId: testCustomerId,
  });

  await RecyclingCenter.deleteMany({
    createdBy: testAdminId,
  });

  await ServiceArea.deleteMany({
    createdBy: testAdminId,
  });

  await WasteCategory.deleteMany({
    createdBy: testAdminId,
  });

  console.log("✓ Temporary test documents removed");
};

// =====================================
// Database Integration Tests
// =====================================

const checkDatabase = async (): Promise<void> => {
  try {
    await connectTestDatabase(TEST_DATABASES.GENERAL);

    console.log("\nStarting EcoLoop database integration tests...\n");

    // Initialize models and indexes

    await Promise.all([
      WasteCategory.init(),
      ServiceArea.init(),
      RecyclingCenter.init(),
      CollectionRequest.init(),
      Payment.init(),
      Notification.init(),
    ]);

    console.log("✓ All models initialized");

    // =====================================
    // 1. Waste Category
    // =====================================

    console.log("\nTesting WasteCategory...\n");

    const category = await WasteCategory.create({
      name: "Integration Test Plastic",

      slug: `integration-plastic-${testId}`,

      description: "Temporary integration test category",

      image: "https://example.com/plastic.jpg",

      examples: ["Plastic bottles"],

      pricePerKg: 15,

      createdBy: testAdminId,
    });

    assert.ok(category._id);

    console.log("✓ Category saved to MongoDB");

    // Test duplicate slug

    await assert.rejects(
      () =>
        WasteCategory.create({
          name: "Duplicate Test Category",

          slug: category.slug,

          description: "Duplicate slug test",

          image: "https://example.com/test.jpg",

          pricePerKg: 20,

          createdBy: testAdminId,
        }),

      isDuplicateKeyError,
    );

    console.log("✓ Duplicate category slug rejected");

    // =====================================
    // 2. Service Area
    // =====================================

    console.log("\nTesting ServiceArea...\n");

    const area = await ServiceArea.create({
      name: `Test Area ${testId}`,

      city: "Dhaka",

      description: "Temporary integration test area",

      createdBy: testAdminId,
    });

    assert.ok(area._id);

    console.log("✓ Service area saved to MongoDB");

    // Test case-insensitive duplicate area

    await assert.rejects(
      () =>
        ServiceArea.create({
          name: area.name.toUpperCase(),

          city: area.city.toLowerCase(),

          description: "Duplicate service area test",

          createdBy: testAdminId,
        }),

      isDuplicateKeyError,
    );

    console.log("✓ Duplicate service area rejected");

    // =====================================
    // 3. Recycling Center
    // =====================================

    console.log("\nTesting RecyclingCenter...\n");

    const center = await RecyclingCenter.create({
      name: `Test Recycling Center ${testId}`,

      address: "Test industrial area",

      city: "Dhaka",

      acceptedCategories: [category._id],

      createdBy: testAdminId,
    });

    assert.ok(center._id);

    console.log("✓ Recycling center saved to MongoDB");

    // Test category relationship

    const populatedCenter = await RecyclingCenter.findById(
      center._id,
    ).populate<{
      acceptedCategories: {
        name: string;
      }[];
    }>("acceptedCategories", "name");

    assert.ok(populatedCenter);

    assert.equal(populatedCenter.acceptedCategories[0]?.name, category.name);

    console.log("✓ Waste category relationship verified");

    // =====================================
    // 4. Collection Request
    // =====================================

    console.log("\nTesting CollectionRequest...\n");

    const preferredDate = new Date();

    preferredDate.setDate(preferredDate.getDate() + 1);

    const request = await CollectionRequest.create({
      requestNumber: `ECO-TEST-${testId}`,

      customerId: testCustomerId,

      customer: {
        name: "Integration Test Customer",
        email: "customer@example.com",
        phone: "01700000000",
      },

      items: [
        {
          categoryId: category._id,

          categoryName: category.name,

          categoryImage: category.image,

          pricePerKg: category.pricePerKg,

          estimatedWeight: 10,

          estimatedFee: 150,
        },
      ],

      pickup: {
        address: "Integration test pickup address",

        areaId: area._id,

        areaName: area.name,

        city: area.city,

        preferredDate,

        preferredTimeSlot: "08:00-10:00",
      },

      pricing: {
        totalEstimatedWeight: 10,

        estimatedFee: 150,
      },

      statusHistory: [
        {
          status: REQUEST_STATUS.REQUESTED,

          changedBy: testCustomerId,

          note: "Integration test request created",
        },
      ],
    });

    assert.ok(request._id);

    console.log("✓ Collection request saved to MongoDB");

    // Test request retrieval

    const savedRequest = await CollectionRequest.findById(request._id);

    assert.ok(savedRequest);

    assert.equal(savedRequest.customerId, testCustomerId);

    assert.equal(savedRequest.status, REQUEST_STATUS.REQUESTED);

    console.log("✓ Collection request retrieved");

    // Test category and service area relationships

    const populatedRequest = await CollectionRequest.findById(request._id)
      .populate("items.categoryId")
      .populate("pickup.areaId");

    assert.ok(populatedRequest);

    assert.ok(populatedRequest.populated("items.categoryId"));

    assert.ok(populatedRequest.populated("pickup.areaId"));

    console.log("✓ Collection request references populated");

    // =====================================
    // 5. Historical Price Snapshot
    // =====================================

    console.log("\nTesting price snapshots...\n");

    category.pricePerKg = 20;

    await category.save();

    const historicalRequest = await CollectionRequest.findById(request._id);

    assert.ok(historicalRequest);

    assert.equal(historicalRequest.items[0]?.pricePerKg, 15);

    assert.equal(historicalRequest.pricing.estimatedFee, 150);

    console.log("✓ Category price updated successfully");

    console.log("✓ Historical request price preserved");

    // =====================================
    // 6. Payment Constraints
    // =====================================

    console.log("\nTesting Payment...\n");

    const paymentData = {
      requestId: request._id,

      requestNumber: request.requestNumber,

      customerId: testCustomerId,

      amount: 150,

      amountInMinorUnits: 15000,
    };

    // =====================================
    // Test 1: Create Pending Payment
    // =====================================

    const payment = await Payment.create({
      ...paymentData,

      transactionId: `test-first-${testId}`,
    });

    assert.equal(payment.status, PAYMENT_STATUS.PENDING);

    assert.equal(payment.gateway, "sslcommerz");

    assert.equal(payment.isVerified, false);

    assert.equal(payment.currency, "BDT");

    console.log("✓ Pending payment saved");

    // =====================================
    // Test 2: Reject Duplicate Pending Payment
    // =====================================

    await assert.rejects(
      () =>
        Payment.create({
          ...paymentData,

          transactionId: `test-pending-duplicate-${testId}`,
        }),

      isDuplicateKeyError,
    );

    console.log("✓ Duplicate pending payment rejected");

    // =====================================
    // Test 3: Mark First Attempt as Failed
    // =====================================

    payment.status = PAYMENT_STATUS.FAILED;

    payment.failedAt = new Date();

    payment.failureReason = "Simulated integration test failure";

    await payment.save();

    assert.equal(payment.status, PAYMENT_STATUS.FAILED);

    console.log("✓ Failed payment attempt saved");

    // =====================================
    // Test 4: Create Retry Payment
    // =====================================

    const retryPayment = await Payment.create({
      ...paymentData,

      transactionId: `test-retry-${testId}`,
    });

    assert.ok(retryPayment._id);

    assert.equal(retryPayment.status, PAYMENT_STATUS.PENDING);

    console.log("✓ Payment retry accepted");

    // =====================================
    // Test 5: Simulate Verified Payment
    // =====================================

    retryPayment.status = PAYMENT_STATUS.PAID;

    retryPayment.isVerified = true;

    retryPayment.sslSessionKey = `test-session-${testId}`;

    retryPayment.sslValidationId = `test-validation-${testId}`;

    retryPayment.sslBankTransactionId = `test-bank-${testId}`;

    retryPayment.gatewayStatus = "VALID";

    retryPayment.paymentMethod = "TEST";

    retryPayment.riskLevel = "0";

    retryPayment.verifiedAt = new Date();

    retryPayment.paidAt = new Date();

    await retryPayment.save();

    assert.equal(retryPayment.status, PAYMENT_STATUS.PAID);

    assert.equal(retryPayment.isVerified, true);

    console.log("✓ Verified payment test record saved");

    // =====================================
    // Test 6: Reject Duplicate Paid Payment
    // =====================================

    await assert.rejects(
      () =>
        Payment.create({
          ...paymentData,

          status: PAYMENT_STATUS.PAID,

          transactionId: `test-paid-duplicate-${testId}`,

          sslValidationId: `test-validation-duplicate-${testId}`,

          isVerified: true,

          verifiedAt: new Date(),

          paidAt: new Date(),
        }),

      isDuplicateKeyError,
    );

    console.log("✓ Duplicate successful payment rejected");

    // =====================================
    // Test 7: Reject Pending Payment After Paid
    // =====================================

    await assert.rejects(
      () =>
        Payment.create({
          ...paymentData,

          transactionId: `test-pending-after-paid-${testId}`,
        }),

      isDuplicateKeyError,
    );

    console.log("✓ Pending payment after successful payment rejected");

    // =====================================
    // Test 8: Reject Duplicate Transaction ID
    // =====================================

    await assert.rejects(
      () =>
        Payment.create({
          ...paymentData,

          status: PAYMENT_STATUS.FAILED,

          transactionId: retryPayment.transactionId,

          failedAt: new Date(),

          failureReason: "Simulated duplicate transaction test",
        }),

      isDuplicateKeyError,
    );

    console.log("✓ Duplicate transaction ID rejected");

    // =====================================
    // Test 9: Reject Duplicate Session Key
    // =====================================

    await assert.rejects(
      () =>
        Payment.create({
          ...paymentData,

          status: PAYMENT_STATUS.FAILED,

          transactionId: `test-session-duplicate-${testId}`,

          sslSessionKey: retryPayment.sslSessionKey,

          failedAt: new Date(),

          failureReason: "Simulated duplicate session test",
        }),

      isDuplicateKeyError,
    );

    console.log("✓ Duplicate gateway session key rejected");

    // =====================================
    // Test 10: Reject Duplicate Validation ID
    // =====================================

    await assert.rejects(
      () =>
        Payment.create({
          ...paymentData,

          status: PAYMENT_STATUS.FAILED,

          transactionId: `test-val-duplicate-${testId}`,

          sslValidationId: retryPayment.sslValidationId,

          failedAt: new Date(),

          failureReason: "Simulated duplicate validation test",
        }),

      isDuplicateKeyError,
    );

    console.log("✓ Duplicate gateway validation ID rejected");

    // =====================================
    // Test 11: Verify Payment Attempt History
    // =====================================

    const paymentAttempts = await Payment.find({
      requestId: request._id,

      customerId: testCustomerId,
    });

    assert.equal(paymentAttempts.length, 2);

    const successfulPaymentCount = await Payment.countDocuments({
      requestId: request._id,

      status: PAYMENT_STATUS.PAID,
    });

    assert.equal(successfulPaymentCount, 1);

    const pendingPaymentCount = await Payment.countDocuments({
      requestId: request._id,

      status: PAYMENT_STATUS.PENDING,
    });

    assert.equal(pendingPaymentCount, 0);

    console.log("✓ Payment attempt history verified");

    console.log("✓ Only one successful payment exists");

    console.log("✓ All payment constraint tests passed");

    // =====================================
    // 7. Notification
    // =====================================

    console.log("\nTesting Notification...\n");

    const notification = await Notification.create({
      userId: testCustomerId,

      type: NOTIFICATION_TYPE.REQUEST_APPROVED,

      title: "Integration Test Notification",

      message: "Temporary notification test",

      requestId: request._id,
    });

    assert.equal(notification.isRead, false);

    console.log("✓ Notification saved");

    const unreadCount = await Notification.countDocuments({
      userId: testCustomerId,

      isRead: false,
    });

    assert.equal(unreadCount, 1);

    console.log("✓ Unread notification count verified");

    notification.isRead = true;

    notification.readAt = new Date();

    await notification.save();

    const updatedUnreadCount = await Notification.countDocuments({
      userId: testCustomerId,

      isRead: false,
    });

    assert.equal(updatedUnreadCount, 0);

    console.log("✓ Notification marked as read");

    // =====================================
    // Final Result
    // =====================================

    console.log("\n=====================================");
    console.log("✓ Database writes verified");
    console.log("✓ Database relationships tested");
    console.log("✓ Unique indexes verified");
    console.log("✓ Historical pricing verified");
    console.log("✓ Payment retry verified");
    console.log("✓ Notification read state verified");
    console.log("=====================================");

    console.log("\nAll database integration tests passed!");
  } catch (error: unknown) {
    console.error("\nDatabase integration test failed:", error);

    process.exitCode = 1;
  } finally {
    try {
      if (
        mongoose.connection.readyState === 1 &&
        mongoose.connection.name === TEST_DATABASES.GENERAL
      ) {
        console.log("\nCleaning up test documents...\n");

        await cleanupTestData();
      }
    } catch (cleanupError: unknown) {
      console.error("Cleanup failed:", cleanupError);

      console.error("Test run ID:", testId);

      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();

      console.log("MongoDB connection closed");
    }
  }
};

void checkDatabase();
