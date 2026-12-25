import mongoose from "mongoose";

import assert from "node:assert/strict";

import { randomUUID } from "node:crypto";

import config from "../config/env.js";

import sslcommerzConfig from "../config/sslcommerz.js";

import Payment from "../models/Payment.js";

import CollectionRequest from "../models/CollectionRequest.js";

import {
  REQUEST_STATUS,
  PAYMENT_STATUS,
  PROCESSING_STATUS,
} from "../constants/statuses.js";

import {
  PAYMENT_GATEWAY,
  PAYMENT_CURRENCY,
  PAYMENT_ATTEMPT_STATUS,
  PAYMENT_FAILURE_REASON,
} from "../constants/payment.js";

import {
  PICKUP_TIME_SLOTS,
} from "../constants/timeSlots.js";

import type {
  ISSLCommerzSessionInput,
  ISSLCommerzSessionResult,
} from "../interfaces/sslcommerz.interface.js";

import {
  PaymentService,
} from "../services/payment.service.js";

import {
  SSLCommerzService,
} from "../services/sslcommerz.service.js";

import {
  generateTransactionId,
} from "../utils/generateTransactionId.js";

import AppError from "../utils/AppError.js";

import SSLCommerzError, {
  SSL_COMMERZ_ERROR_CLASSIFICATION,
} from "../utils/SSLCommerzError.js";

// =====================================
// Test Configuration
// =====================================

const testId = randomUUID();

const testCustomerId =
  `payment-integration-test-${testId}`;

const testOperatorId =
  `payment-test-operator-${testId}`;

const testAdminId =
  `payment-test-admin-${testId}`;

const testDatabaseName =
  "EcoCycle_payment_integration_test";

const testAmount = 150;

const testAmountInMinorUnits = 15000;

let passedTests = 0;

let gatewayCallCount = 0;

let requestCounter = 0;

// =====================================
// Preserve Original Functions
// =====================================

const originalCreateSession =
  SSLCommerzService.createSession;

const originalFetch = globalThis.fetch;

// =====================================
// Environment Safety
// =====================================

const verifyTestEnvironment = (): void => {
  assert.equal(
    config.nodeEnv,
    "development",
    "Integration tests require development mode"
  );

  assert.equal(
    sslcommerzConfig.isLive,
    false,
    "Integration tests require sandbox mode"
  );

  assert.notEqual(
    testDatabaseName.toLowerCase(),
    config.dbName.toLowerCase(),
    "Test database must differ from application database"
  );

  assert.equal(
    mongoose.connection.readyState,
    0,
    "An existing MongoDB connection is not allowed"
  );
};

// =====================================
// Prevent Real External Gateway Requests
// =====================================

const blockExternalFetch = (): void => {
  globalThis.fetch = async () => {
    throw new Error(
      "External HTTP requests are blocked during integration tests"
    );
  };
};

// =====================================
// Connect To Isolated Test Database
// =====================================

const connectTestDatabase =
  async (): Promise<void> => {
    await mongoose.connect(
      config.mongodbUri,
      {
        dbName: testDatabaseName,

        serverSelectionTimeoutMS: 10000,

        autoIndex: true,

        autoCreate: true,
      }
    );

    assert.equal(
      mongoose.connection.name,
      testDatabaseName,
      "Connected to an unexpected database"
    );

    await CollectionRequest.init();

    await Payment.init();

    const paymentIndexes =
      await Payment.collection.indexes();

    const activePaymentIndex =
      paymentIndexes.find(
        (index) =>
          index.name ===
          "unique_active_or_paid_payment_per_request"
      );

    assert.ok(
      activePaymentIndex,
      "Active payment uniqueness index is missing"
    );

    assert.equal(
      activePaymentIndex.unique,
      true
    );

    console.log(
      "Isolated test database connected:",
      mongoose.connection.name
    );

    console.log(
      "Payment uniqueness index verified"
    );
  };

// =====================================
// Test Result Helper
// =====================================

const pass = (
  testNumber: number,
  description: string
): void => {
  passedTests += 1;

  console.log(
    `[PASS] Test ${testNumber}: ${description}`
  );
};

// =====================================
// Error Assertion Helper
// =====================================

const hasStatusCode = (
  statusCode: number
) => {
  return (error: unknown): boolean =>
    error instanceof AppError &&
    error.statusCode === statusCode;
};

// =====================================
// Create Payment-Ready Request Fixture
// =====================================

const createPaymentReadyRequest =
  async () => {
    requestCounter += 1;

    const now = new Date();

    const timeSlot =
      PICKUP_TIME_SLOTS[0];

    assert.ok(
      timeSlot,
      "No valid pickup time slot exists"
    );

    const request =
      await CollectionRequest.create({
        requestNumber:
          `ECO-PAYMENT-TEST-${testId}-${requestCounter}`,

        customerId: testCustomerId,

        customer: {
          name: "Payment Test Customer",

          email: "customer@example.com",

          phone: "01700000000",
        },

        operatorId: testOperatorId,

        operator: {
          name: "Payment Test Operator",

          email: "operator@example.com",

          phone: "01800000000",
        },

        items: [
          {
            categoryId:
              new mongoose.Types.ObjectId(),

            categoryName: "Test Plastic Waste",

            pricePerKg: 15,

            estimatedWeight: 10,

            actualWeight: 10,

            estimatedFee: testAmount,

            finalFee: testAmount,
          },
        ],

        pickup: {
          address: "Synthetic Test Address",

          areaId:
            new mongoose.Types.ObjectId(),

          areaName: "Test Service Area",

          city: "Dhaka",

          preferredDate: now,

          preferredTimeSlot: timeSlot,
        },

        schedule: {
          confirmedDate: now,

          confirmedTimeSlot: timeSlot,

          scheduledAt: now,
        },

        collectionDetails: {
          collectedAt: now,

          notes: "Synthetic collection fixture",
        },

        pricing: {
          currency: PAYMENT_CURRENCY.BDT,

          totalEstimatedWeight: 10,

          totalActualWeight: 10,

          estimatedFee: testAmount,

          finalFee: testAmount,
        },

        status:
          REQUEST_STATUS.AWAITING_PAYMENT,

        paymentStatus:
          PAYMENT_STATUS.UNPAID,

        processingStatus:
          PROCESSING_STATUS.PENDING,

        approvedBy: testAdminId,

        approvedAt: now,

        assignedBy: testAdminId,

        assignedAt: now,

        statusHistory: [
          {
            status: REQUEST_STATUS.REQUESTED,

            changedBy: testCustomerId,

            changedAt: now,
          },

          {
            status: REQUEST_STATUS.APPROVED,

            changedBy: testAdminId,

            changedAt: now,
          },

          {
            status: REQUEST_STATUS.SCHEDULED,

            changedBy: testOperatorId,

            changedAt: now,
          },

          {
            status: REQUEST_STATUS.COLLECTED,

            changedBy: testOperatorId,

            changedAt: now,
          },

          {
            status:
              REQUEST_STATUS.AWAITING_PAYMENT,

            changedBy: testOperatorId,

            changedAt: now,

            note: "Final fee confirmed for testing",
          },
        ],
      });

    return request;
  };

// =====================================
// Mock Successful Gateway Session
// =====================================

const createMockSession = (
  input: ISSLCommerzSessionInput
): ISSLCommerzSessionResult => {
  assert.equal(
    input.amountInMinorUnits,
    testAmountInMinorUnits
  );

  assert.equal(
    input.currency,
    PAYMENT_CURRENCY.BDT
  );

  return {
    transactionId: input.transactionId,

    sessionKey: `mock-session-${randomUUID()}`,

    gatewayPageUrl:
      `${sslcommerzConfig.baseUrl}/mock-checkout/${input.transactionId}`,

    gatewayStatus: "SUCCESS",
  };
};

const mockSuccessfulGateway = (): void => {
  SSLCommerzService.createSession =
    async (input) => {
      gatewayCallCount += 1;

      return createMockSession(input);
    };
};

// =====================================
// Mock Gateway Error
// =====================================

const mockGatewayError = (
  error: Error
): void => {
  SSLCommerzService.createSession =
    async () => {
      gatewayCallCount += 1;

      throw error;
    };
};

// =====================================
// Read Request And Payment State
// =====================================

const getRequestState = async (
  requestId: string
) => {
  const request =
    await CollectionRequest.findOne({
      _id: requestId,

      customerId: testCustomerId,
    });

  assert.ok(
    request,
    "Test collection request was not found"
  );

  return request;
};

const getPaymentAttempts = async (
  requestId: string
) => {
  return Payment.find({
    requestId,

    customerId: testCustomerId,
  }).sort({
    createdAt: 1,

    _id: 1,
  });
};

// =====================================
// Verify Pending Reservation
// =====================================

const assertPendingReservation = async (
  requestId: string,
  expectGatewaySession = false
): Promise<void> => {
  const request =
    await getRequestState(requestId);

  const payments =
    await getPaymentAttempts(requestId);

  assert.equal(
    request.status,
    REQUEST_STATUS.AWAITING_PAYMENT
  );

  assert.equal(
    request.paymentStatus,
    PAYMENT_STATUS.PENDING
  );

  assert.equal(payments.length, 1);

  const payment = payments[0];

  assert.ok(payment);

  assert.equal(
    payment.status,
    PAYMENT_ATTEMPT_STATUS.PENDING
  );

  assert.equal(payment.isVerified, false);

  assert.equal(payment.verifiedAt, null);

  assert.equal(payment.paidAt, null);

  assert.equal(payment.failedAt, null);

  assert.equal(payment.cancelledAt, null);

  assert.equal(payment.failureReason, "");

  assert.equal(
    payment.amountInMinorUnits,
    testAmountInMinorUnits
  );

  if (expectGatewaySession) {
    assert.ok(payment.sslSessionKey);

    assert.ok(payment.gatewayPageUrl);

    assert.equal(
      payment.gatewayStatus,
      "SUCCESS"
    );
  } else {
    assert.equal(payment.sslSessionKey, null);

    assert.equal(payment.gatewayPageUrl, null);

    assert.equal(payment.gatewayStatus, null);
  }
};

// =====================================
// Verify Failed Reservation
// =====================================

const assertFailedReservation = async (
  requestId: string
): Promise<void> => {
  const request =
    await getRequestState(requestId);

  const payments =
    await getPaymentAttempts(requestId);

  assert.equal(
    request.status,
    REQUEST_STATUS.AWAITING_PAYMENT
  );

  assert.equal(
    request.paymentStatus,
    PAYMENT_STATUS.FAILED
  );

  assert.equal(payments.length, 1);

  const payment = payments[0];

  assert.ok(payment);

  assert.equal(
    payment.status,
    PAYMENT_ATTEMPT_STATUS.FAILED
  );

  assert.equal(payment.isVerified, false);

  assert.equal(payment.verifiedAt, null);

  assert.equal(payment.paidAt, null);

  assert.equal(payment.cancelledAt, null);

  assert.ok(
    payment.failedAt instanceof Date
  );

  assert.equal(
    payment.failureReason,
    PAYMENT_FAILURE_REASON.GATEWAY_INITIATION_FAILED
  );

  assert.equal(payment.sslSessionKey, null);

  assert.equal(payment.gatewayPageUrl, null);
};

// =====================================
// Scoped Test Data Cleanup
// =====================================

const cleanupTestData =
  async (): Promise<void> => {
    if (
      mongoose.connection.readyState !== 1
    ) {
      return;
    }

    assert.equal(
      mongoose.connection.name,
      testDatabaseName,
      "Cleanup refused for unexpected database"
    );

    const deletedPayments =
      await Payment.deleteMany({
        customerId: testCustomerId,
      });

    const deletedRequests =
      await CollectionRequest.deleteMany({
        customerId: testCustomerId,
      });

    const remainingPayments =
      await Payment.countDocuments({
        customerId: testCustomerId,
      });

    const remainingRequests =
      await CollectionRequest.countDocuments({
        customerId: testCustomerId,
      });

    assert.equal(remainingPayments, 0);

    assert.equal(remainingRequests, 0);

    console.log(
      "\nTemporary payments removed:",
      deletedPayments.deletedCount
    );

    console.log(
      "Temporary requests removed:",
      deletedRequests.deletedCount
    );

    console.log(
      "Remaining test payments:",
      remainingPayments
    );

    console.log(
      "Remaining test requests:",
      remainingRequests
    );

    console.log(
      "Scoped test data cleanup verified"
    );
  };

// =====================================
// Main Integration Tests
// =====================================

const checkPaymentInitiationFailures =
  async (): Promise<void> => {
    try {
      verifyTestEnvironment();

      blockExternalFetch();

      await connectTestDatabase();

      console.log(
        "\nStarting payment failure integration tests...\n"
      );

      // =====================================
      // Test 1: Successful Session Creation
      // =====================================

      const successfulRequest =
        await createPaymentReadyRequest();

      const successfulRequestId =
        successfulRequest._id.toString();

      mockSuccessfulGateway();

      const successfulResult =
        await PaymentService.initiatePayment(
          testCustomerId,
          {
            requestId: successfulRequestId,
          }
        );

      assert.equal(
        successfulResult.requestId,
        successfulRequestId
      );

      assert.equal(
        successfulResult.amount,
        testAmount
      );

      assert.equal(
        successfulResult.status,
        PAYMENT_ATTEMPT_STATUS.PENDING
      );

      assert.ok(
        successfulResult.gatewayPageUrl
      );

      assert.equal(
        "sslSessionKey" in successfulResult,
        false
      );

      assert.equal(
        "sslValidationId" in successfulResult,
        false
      );

      await assertPendingReservation(
        successfulRequestId,
        true
      );

      pass(
        1,
        "Successful gateway session persisted"
      );

      // =====================================
      // Test 2: Safe Pre-Dispatch Failure
      // =====================================

      const failedRequest =
        await createPaymentReadyRequest();

      const failedRequestId =
        failedRequest._id.toString();

      const safeFailure =
        new SSLCommerzError(
          500,

          "Simulated pre-dispatch failure",

          SSL_COMMERZ_ERROR_CLASSIFICATION
            .NOT_DISPATCHED
        );

      mockGatewayError(safeFailure);

      await assert.rejects(
        () =>
          PaymentService.initiatePayment(
            testCustomerId,
            {
              requestId: failedRequestId,
            }
          ),

        (error: unknown) =>
          error === safeFailure
      );

      await assertFailedReservation(
        failedRequestId
      );

      pass(
        2,
        "Safe failure atomically released reservation"
      );

      // =====================================
      // Test 3: Retry After Safe Failure
      // =====================================

      const previousAttempts =
        await getPaymentAttempts(
          failedRequestId
        );

      const previousPayment =
        previousAttempts[0];

      assert.ok(previousPayment);

      mockSuccessfulGateway();

      const retryResult =
        await PaymentService.initiatePayment(
          testCustomerId,
          {
            requestId: failedRequestId,
          }
        );

      assert.notEqual(
        retryResult.paymentId,
        previousPayment._id.toString()
      );

      assert.notEqual(
        retryResult.transactionId,
        previousPayment.transactionId
      );

      const retryAttempts =
        await getPaymentAttempts(
          failedRequestId
        );

      assert.equal(
        retryAttempts.length,
        2
      );

      const failedAttempts =
        retryAttempts.filter(
          (payment) =>
            payment.status ===
            PAYMENT_ATTEMPT_STATUS.FAILED
        );

      const pendingAttempts =
        retryAttempts.filter(
          (payment) =>
            payment.status ===
            PAYMENT_ATTEMPT_STATUS.PENDING
        );

      assert.equal(failedAttempts.length, 1);

      assert.equal(pendingAttempts.length, 1);

      assert.equal(
        failedAttempts[0]?._id.toString(),
        previousPayment._id.toString()
      );

      assert.ok(
        pendingAttempts[0]?.sslSessionKey
      );

      const retriedRequest =
        await getRequestState(
          failedRequestId
        );

      assert.equal(
        retriedRequest.paymentStatus,
        PAYMENT_STATUS.PENDING
      );

      pass(
        3,
        "Retry created a new payment and preserved failed history"
      );

      // =====================================
      // Test 4: Gateway Timeout
      // =====================================

      const timeoutRequest =
        await createPaymentReadyRequest();

      const timeoutRequestId =
        timeoutRequest._id.toString();

      mockGatewayError(
        new SSLCommerzError(
          504,

          "Simulated gateway timeout",

          SSL_COMMERZ_ERROR_CLASSIFICATION
            .UNCERTAIN_OUTCOME
        )
      );

      await assert.rejects(
        () =>
          PaymentService.initiatePayment(
            testCustomerId,
            {
              requestId: timeoutRequestId,
            }
          ),

        hasStatusCode(504)
      );

      await assertPendingReservation(
        timeoutRequestId
      );

      pass(
        4,
        "Gateway timeout preserved pending reservation"
      );

      // =====================================
      // Test 5: Ambiguous Gateway Rejection
      // =====================================

      const ambiguousRequest =
        await createPaymentReadyRequest();

      const ambiguousRequestId =
        ambiguousRequest._id.toString();

      mockGatewayError(
        new SSLCommerzError(
          502,

          "Simulated ambiguous gateway rejection",

          SSL_COMMERZ_ERROR_CLASSIFICATION
            .UNCERTAIN_OUTCOME
        )
      );

      await assert.rejects(
        () =>
          PaymentService.initiatePayment(
            testCustomerId,
            {
              requestId: ambiguousRequestId,
            }
          ),

        hasStatusCode(502)
      );

      await assertPendingReservation(
        ambiguousRequestId
      );

      pass(
        5,
        "Ambiguous rejection preserved pending reservation"
      );

      // =====================================
      // Test 6: Unexpected Gateway Exception
      // =====================================

      const unexpectedRequest =
        await createPaymentReadyRequest();

      const unexpectedRequestId =
        unexpectedRequest._id.toString();

      const unexpectedError =
        new Error(
          "Simulated unexpected gateway exception"
        );

      mockGatewayError(unexpectedError);

      await assert.rejects(
        () =>
          PaymentService.initiatePayment(
            testCustomerId,
            {
              requestId: unexpectedRequestId,
            }
          ),

        (error: unknown) =>
          error === unexpectedError
      );

      await assertPendingReservation(
        unexpectedRequestId
      );

      pass(
        6,
        "Unexpected exception preserved reservation"
      );

      // =====================================
      // Test 7: Duplicate Pending Attempt
      // =====================================

      mockSuccessfulGateway();

      const callsBeforeDuplicate =
        gatewayCallCount;

      await assert.rejects(
        () =>
          PaymentService.initiatePayment(
            testCustomerId,
            {
              requestId: timeoutRequestId,
            }
          ),

        hasStatusCode(409)
      );

      assert.equal(
        gatewayCallCount,
        callsBeforeDuplicate
      );

      await assertPendingReservation(
        timeoutRequestId
      );

      pass(
        7,
        "Duplicate pending attempt blocked before gateway call"
      );

      // =====================================
      // Test 8: Failure Transaction Rollback
      // =====================================

      const rollbackRequest =
        await createPaymentReadyRequest();

      const rollbackRequestId =
        rollbackRequest._id.toString();

      SSLCommerzService.createSession =
        async () => {
          gatewayCallCount += 1;

          // Introduce a temporary request
          // pricing mismatch after reservation.
          //
          // This causes the conditional request
          // update in failure recovery to fail.

          const changedRequest =
            await CollectionRequest.updateOne(
              {
                _id: rollbackRequestId,

                customerId: testCustomerId,

                paymentStatus:
                  PAYMENT_STATUS.PENDING,
              },

              {
                $set: {
                  "pricing.finalFee":
                    testAmount + 1,
                },
              }
            );

          assert.equal(
            changedRequest.modifiedCount,
            1
          );

          throw new SSLCommerzError(
            500,

            "Simulated safe gateway failure",

            SSL_COMMERZ_ERROR_CLASSIFICATION
              .NOT_DISPATCHED
          );
        };

      await assert.rejects(
        () =>
          PaymentService.initiatePayment(
            testCustomerId,
            {
              requestId: rollbackRequestId,
            }
          ),

        (error: unknown) =>
          error instanceof AppError &&
          error.statusCode === 500 &&
          error.message ===
            "Unable to confirm payment initiation failure recovery"
      );

      // Payment.save() occurred inside the
      // failed recovery transaction.
      //
      // Its FAILED status must be rolled back.

      await assertPendingReservation(
        rollbackRequestId
      );

      const changedRollbackRequest =
        await getRequestState(
          rollbackRequestId
        );

      assert.equal(
        changedRollbackRequest.pricing.finalFee,
        testAmount + 1
      );

      // Restore the synthetic fixture.

      const restoredRequest =
        await CollectionRequest.updateOne(
          {
            _id: rollbackRequestId,

            customerId: testCustomerId,
          },

          {
            $set: {
              "pricing.finalFee": testAmount,
            },
          }
        );

      assert.equal(
        restoredRequest.modifiedCount,
        1
      );

      await assertPendingReservation(
        rollbackRequestId
      );

      pass(
        8,
        "Failed recovery transaction rolled back payment changes"
      );

      // =====================================
      // Test 9: Gateway Session Persistence
      // Failure
      // =====================================

      const persistenceRequest =
        await createPaymentReadyRequest();

      const persistenceRequestId =
        persistenceRequest._id.toString();

      // Reuse an existing session key to
      // trigger the actual MongoDB unique index.

      const existingPayments =
        await getPaymentAttempts(
          successfulRequestId
        );

      const existingPayment =
        existingPayments[0];

      assert.ok(existingPayment);

      const existingSessionKey =
        existingPayment.sslSessionKey;

      assert.ok(existingSessionKey);

      SSLCommerzService.createSession =
        async (input) => {
          gatewayCallCount += 1;

          return {
            ...createMockSession(input),

            sessionKey: existingSessionKey,
          };
        };

      await assert.rejects(
        () =>
          PaymentService.initiatePayment(
            testCustomerId,
            {
              requestId: persistenceRequestId,
            }
          ),

        (error: unknown) =>
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === 11000
      );

      await assertPendingReservation(
        persistenceRequestId
      );

      await assertPendingReservation(
        successfulRequestId,
        true
      );

      const preservedPayment =
        await Payment.findById(
          existingPayment._id
        );

      assert.ok(preservedPayment);

      assert.equal(
        preservedPayment.sslSessionKey,
        existingSessionKey
      );

      pass(
        9,
        "Session persistence failure preserved both reservations"
      );

      // =====================================
      // Test 10: Existing Successful Payment
      // =====================================

      const paidRequest =
        await createPaymentReadyRequest();

      const paidRequestId =
        paidRequest._id.toString();

      const paidAt = new Date();

      // Synthetic verified payment.
      // No real gateway transaction occurs.

      const paidPayment =
        await Payment.create({
          requestId: paidRequest._id,

          requestNumber:
            paidRequest.requestNumber,

          customerId: testCustomerId,

          amount: testAmount,

          amountInMinorUnits:
            testAmountInMinorUnits,

          currency: PAYMENT_CURRENCY.BDT,

          gateway:
            PAYMENT_GATEWAY.SSLCOMMERZ,

          transactionId:
            generateTransactionId(),

          sslValidationId:
            `mock-validation-${randomUUID()}`,

          status:
            PAYMENT_ATTEMPT_STATUS.PAID,

          gatewayStatus: "VALIDATED",

          riskLevel: "0",

          isVerified: true,

          verifiedAt: paidAt,

          paidAt,
        });

      const paidRequestUpdate =
        await CollectionRequest.updateOne(
          {
            _id: paidRequestId,

            customerId: testCustomerId,
          },

          {
            $set: {
              status: REQUEST_STATUS.PAID,

              paymentStatus:
                PAYMENT_STATUS.PAID,
            },
          }
        );

      assert.equal(
        paidRequestUpdate.modifiedCount,
        1
      );

      mockSuccessfulGateway();

      const callsBeforePaidAttempt =
        gatewayCallCount;

      await assert.rejects(
        () =>
          PaymentService.initiatePayment(
            testCustomerId,
            {
              requestId: paidRequestId,
            }
          ),

        hasStatusCode(409)
      );

      assert.equal(
        gatewayCallCount,
        callsBeforePaidAttempt
      );

      const preservedPaidRequest =
        await getRequestState(
          paidRequestId
        );

      const preservedPaidAttempts =
        await getPaymentAttempts(
          paidRequestId
        );

      assert.equal(
        preservedPaidRequest.status,
        REQUEST_STATUS.PAID
      );

      assert.equal(
        preservedPaidRequest.paymentStatus,
        PAYMENT_STATUS.PAID
      );

      assert.equal(
        preservedPaidAttempts.length,
        1
      );

      const preservedPaidPayment =
        preservedPaidAttempts[0];

      assert.ok(preservedPaidPayment);

      assert.equal(
        preservedPaidPayment._id.toString(),
        paidPayment._id.toString()
      );

      assert.equal(
        preservedPaidPayment.status,
        PAYMENT_ATTEMPT_STATUS.PAID
      );

      assert.equal(
        preservedPaidPayment.isVerified,
        true
      );

      assert.equal(
        preservedPaidPayment.paidAt?.getTime(),
        paidAt.getTime()
      );

      assert.equal(
        preservedPaidPayment.failedAt,
        null
      );

      pass(
        10,
        "Existing successful payment protected from duplicate or downgrade"
      );

      // =====================================
      // Final Test Assertions
      // =====================================

      assert.equal(passedTests, 10);

      assert.equal(gatewayCallCount, 8);

      assert.equal(requestCounter, 8);

      const totalPayments =
        await Payment.countDocuments({
          customerId: testCustomerId,
        });

      const totalRequests =
        await CollectionRequest.countDocuments({
          customerId: testCustomerId,
        });

      assert.equal(totalPayments, 9);

      assert.equal(totalRequests, 8);

      console.log(
        "\n====================================="
      );

      console.log(
        "Integration tests passed:",
        passedTests
      );

      console.log(
        "Mocked gateway calls:",
        gatewayCallCount
      );

      console.log(
        "Temporary payment records:",
        totalPayments
      );

      console.log(
        "Temporary request records:",
        totalRequests
      );

      console.log(
        "====================================="
      );
    } catch (error: unknown) {
      console.error(
        "\nPayment integration test failed:",
        error
      );

      process.exitCode = 1;
    } finally {
      // Restore original gateway functions.

      SSLCommerzService.createSession =
        originalCreateSession;

      globalThis.fetch = originalFetch;

      try {
        await cleanupTestData();
      } catch (cleanupError: unknown) {
        console.error(
          "Test data cleanup failed:",
          cleanupError
        );

        console.error(
          "Test database:",
          testDatabaseName
        );

        console.error(
          "Test customer ID:",
          testCustomerId
        );

        process.exitCode = 1;
      } finally {
        await mongoose.disconnect();

        console.log(
          "MongoDB connection closed"
        );
      }
    }

    if (process.exitCode !== 1) {
      console.log(
        "\nAll 10 payment failure integration tests passed!"
      );
    }
  };

void checkPaymentInitiationFailures();