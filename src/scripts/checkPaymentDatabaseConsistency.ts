import mongoose from "mongoose";

import assert from "node:assert/strict";

import config from "../config/env.js";

import auditPaymentConsistency from "../utils/auditPaymentConsistency.js";

// =====================================
// Test Database Configuration
// =====================================

const testDatabaseName = "EcoCycle_payment_integration_test";

// =====================================
// Connect To Database
// =====================================

const connectDatabase = async (databaseName: string) => {
  await mongoose.connect(config.mongodbUri, {
    dbName: databaseName,

    autoIndex: false,

    autoCreate: false,

    serverSelectionTimeoutMS: 10000,
  });

  const db = mongoose.connection.db;

  assert.ok(db);

  assert.equal(
    db.databaseName,
    databaseName,
    "Connected to an unexpected database",
  );

  return db;
};

// =====================================
// Verify Isolated Test Database
// =====================================

const verifyTestDatabase = async (): Promise<void> => {
  try {
    const db = await connectDatabase(testDatabaseName);

    console.log("\nChecking isolated test database...");

    const payments = db.collection("payments");

    const requests = db.collection("collection_requests");

    const paymentCount = await payments.countDocuments();

    const requestCount = await requests.countDocuments();

    console.log({
      database: db.databaseName,

      paymentCount,

      collectionRequestCount: requestCount,
    });

    assert.equal(paymentCount, 0);

    assert.equal(requestCount, 0);

    console.log("[PASS] Test database cleanup verified");

    // =====================================
    // Verify Payment Indexes
    // =====================================

    const indexes = await payments.indexes();

    assert.equal(indexes.length, 9);

    const expectedIndexNames = [
      "_id_",
      "unique_active_or_paid_payment_per_request",
      "unique_payment_transaction_id",
      "sslSessionKey_1",
      "sslValidationId_1",
      "customerId_1_createdAt_-1",
      "requestId_1_createdAt_-1",
      "status_1_paidAt_1",
      "customerId_1_status_1_paidAt_1",
    ];

    for (const name of expectedIndexNames) {
      assert.ok(
        indexes.some((index) => index.name === name),
        `Missing payment index: ${name}`,
      );
    }

    const activePaymentIndex = indexes.find(
      (index) => index.name === "unique_active_or_paid_payment_per_request",
    );

    assert.ok(activePaymentIndex);

    assert.equal(activePaymentIndex.unique, true);

    assert.deepEqual(activePaymentIndex.key, { requestId: 1 });

    assert.deepEqual(activePaymentIndex.partialFilterExpression, {
      status: {
        $in: ["PENDING", "PAID"],
      },
    });

    const uniqueIndexNames = [
      "unique_payment_transaction_id",
      "sslSessionKey_1",
      "sslValidationId_1",
    ];
    // =====================================
    // Verify Unique Index Definitions
    // =====================================

    const transactionIndex = indexes.find(
      (index) => index.name === "unique_payment_transaction_id",
    );

    assert.ok(transactionIndex);

    assert.deepEqual(transactionIndex.key, {
      transactionId: 1,
    });

    assert.equal(transactionIndex.partialFilterExpression, undefined);

    const sessionIndex = indexes.find(
      (index) => index.name === "sslSessionKey_1",
    );

    assert.ok(sessionIndex);

    assert.deepEqual(sessionIndex.key, {
      sslSessionKey: 1,
    });

    assert.deepEqual(sessionIndex.partialFilterExpression, {
      sslSessionKey: {
        $type: "string",
      },
    });

    const validationIndex = indexes.find(
      (index) => index.name === "sslValidationId_1",
    );

    assert.ok(validationIndex);

    assert.deepEqual(validationIndex.key, {
      sslValidationId: 1,
    });

    assert.deepEqual(validationIndex.partialFilterExpression, {
      sslValidationId: {
        $type: "string",
      },
    });

    console.log("[PASS] Unique payment index definitions verified");

    for (const name of uniqueIndexNames) {
      const index = indexes.find((item) => item.name === name);

      assert.ok(index);

      assert.equal(index.unique, true);
    }

    // =====================================
    // Verify Customer Financial Dashboard Index
    // =====================================

    const customerFinancialIndex = indexes.find(
      (index) => index.name === "customerId_1_status_1_paidAt_1",
    );

    assert.ok(
      customerFinancialIndex,
      "Customer financial dashboard index is missing",
    );

    assert.deepEqual(Object.entries(customerFinancialIndex.key), [
      ["customerId", 1],
      ["status", 1],
      ["paidAt", 1],
    ]);

    assert.notEqual(customerFinancialIndex.unique, true);

    assert.equal(customerFinancialIndex.partialFilterExpression, undefined);

    console.log("[PASS] Customer financial dashboard index verified");

    console.log("Total payment indexes:", indexes.length);

    console.dir(
      indexes.map((index) => ({
        name: index.name,

        key: index.key,

        unique: index.name === "_id_" || index.unique === true,

        partialFilterExpression: index.partialFilterExpression ?? null,
      })),
      { depth: null },
    );

    console.log("[PASS] All 9 payment indexes verified");

    console.log("[PASS] Active payment uniqueness constraint verified");
  } finally {
    await mongoose.disconnect();
  }
};

// =====================================
// Verify Application Database
// =====================================

const verifyApplicationDatabase = async (): Promise<void> => {
  try {
    const db = await connectDatabase(config.dbName);

    console.log("\nChecking application database...");

    const payments = db.collection("payments");

    const requests = db.collection("collection_requests");

    // =====================================
    // Verify Test Data Isolation
    // =====================================

    const testFilter = {
      customerId: {
        $regex: "^payment-integration-test-",
      },
    };

    const integrationTestPayments = await payments.countDocuments(testFilter);

    const integrationTestRequests = await requests.countDocuments(testFilter);

    console.log({
      database: db.databaseName,

      totalPayments: await payments.countDocuments(),

      totalCollectionRequests: await requests.countDocuments(),

      integrationTestPayments,

      integrationTestRequests,
    });

    assert.equal(integrationTestPayments, 0);

    assert.equal(integrationTestRequests, 0);

    console.log("[PASS] Application database isolation verified");

    // =====================================
    // Detect Duplicate Active Payments
    // =====================================

    const duplicateActivePayments = await payments
      .aggregate([
        {
          $match: {
            status: {
              $in: ["PENDING", "PAID"],
            },
          },
        },
        {
          $group: {
            _id: "$requestId",

            count: { $sum: 1 },
          },
        },
        {
          $match: {
            count: { $gt: 1 },
          },
        },
        {
          $count: "count",
        },
      ])
      .toArray();

    // =====================================
    // Detect Unverified Paid Payments
    // =====================================

    const unverifiedPaidPayments = await payments.countDocuments({
      status: "PAID",

      isVerified: { $ne: true },
    });

    // =====================================
    // Verify Payment-To-Request Consistency
    // =====================================

    const inconsistentActivePayments = await payments
      .aggregate([
        {
          $match: {
            status: {
              $in: ["PENDING", "PAID"],
            },
          },
        },
        {
          $lookup: {
            from: "collection_requests",

            localField: "requestId",

            foreignField: "_id",

            as: "request",
          },
        },
        {
          $unwind: {
            path: "$request",

            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $match: {
            $expr: {
              $or: [
                {
                  $ne: [
                    "$status",
                    {
                      $ifNull: ["$request.paymentStatus", null],
                    },
                  ],
                },
                {
                  $ne: [
                    "$customerId",
                    {
                      $ifNull: ["$request.customerId", null],
                    },
                  ],
                },
              ],
            },
          },
        },
        {
          $count: "count",
        },
      ])
      .toArray();

    // =====================================
    // Verify Request-To-Payment Consistency
    // =====================================

    const requestsWithoutMatchingPayment = await requests
      .aggregate([
        {
          $match: {
            paymentStatus: {
              $in: ["PENDING", "PAID"],
            },
          },
        },
        {
          $lookup: {
            from: "payments",

            let: {
              requestId: "$_id",

              paymentStatus: "$paymentStatus",

              customerId: "$customerId",
            },

            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      {
                        $eq: ["$requestId", "$$requestId"],
                      },
                      {
                        $eq: ["$status", "$$paymentStatus"],
                      },
                      {
                        $eq: ["$customerId", "$$customerId"],
                      },
                    ],
                  },
                },
              },
            ],

            as: "matchingPayments",
          },
        },
        {
          $match: {
            "matchingPayments.0": {
              $exists: false,
            },
          },
        },
        {
          $count: "count",
        },
      ])
      .toArray();

    // =====================================
    // Consistency Audit Results
    // =====================================

    const auditResult = {
      duplicateActivePayments: duplicateActivePayments[0]?.count ?? 0,

      unverifiedPaidPayments,

      inconsistentActivePayments: inconsistentActivePayments[0]?.count ?? 0,

      requestsWithoutMatchingPayment:
        requestsWithoutMatchingPayment[0]?.count ?? 0,
    };

    console.log(auditResult);

    assert.equal(auditResult.duplicateActivePayments, 0);

    assert.equal(auditResult.unverifiedPaidPayments, 0);

    assert.equal(auditResult.inconsistentActivePayments, 0);

    assert.equal(auditResult.requestsWithoutMatchingPayment, 0);

    console.log("[PASS] Payment consistency audit verified");

    // =====================================
    // Extended Payment Lifecycle Audit
    // =====================================

    const extendedAuditResult = await auditPaymentConsistency(db);

    console.log("\nExtended payment consistency audit:");

    console.table(extendedAuditResult);

    for (const [check, count] of Object.entries(extendedAuditResult)) {
      assert.equal(
        count,

        0,

        `Payment consistency violation: ${check}`,
      );
    }

    console.log("[PASS] Extended payment lifecycle audit verified");
  } finally {
    await mongoose.disconnect();
  }
};

// =====================================
// Main Verification Function
// =====================================

const checkPaymentDatabaseConsistency = async (): Promise<void> => {
  try {
    assert.equal(config.nodeEnv, "development");

    assert.equal(config.sslcommerzIsLive, false);

    assert.notEqual(
      config.dbName.toLowerCase(),
      testDatabaseName.toLowerCase(),
    );

    await verifyTestDatabase();

    await verifyApplicationDatabase();

    console.log("\n=====================================");

    console.log("All payment database consistency checks passed!");

    console.log("=====================================");
  } catch (error: unknown) {
    console.error("\nPayment database verification failed", {
      classification:
        error instanceof assert.AssertionError
          ? "CONSISTENCY_ASSERTION_FAILED"
          : "DATABASE_AUDIT_FAILED",
    });

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();

    console.log("MongoDB connection closed");
  }
};

void checkPaymentDatabaseConsistency();
