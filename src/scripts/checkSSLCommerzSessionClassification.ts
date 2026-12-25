
import assert from "node:assert/strict";

import sslcommerzConfig from "../config/sslcommerz.js";

import {
  PAYMENT_CURRENCY,
} from "../constants/payment.js";

import type {
  ISSLCommerzSessionInput,
} from "../interfaces/sslcommerz.interface.js";

import {
  SSLCommerzService,
} from "../services/sslcommerz.service.js";

import {
  generateTransactionId,
} from "../utils/generateTransactionId.js";

import {
  CollectionFee,
} from "../utils/collectionFee.js";

import AppError from "../utils/AppError.js";

import SSLCommerzError, {
  SSL_COMMERZ_ERROR_CLASSIFICATION,
} from "../utils/SSLCommerzError.js";

import type {
  SSLCommerzErrorClassification,
} from "../utils/SSLCommerzError.js";

// =====================================
// Classification Constants
// =====================================

const {
  NOT_DISPATCHED,
  UNCERTAIN_OUTCOME,
} = SSL_COMMERZ_ERROR_CLASSIFICATION;

// =====================================
// Create Valid Test Session Input
// =====================================

const createValidInput =
  (): ISSLCommerzSessionInput => ({
    transactionId:
      generateTransactionId(),

    requestNumber:
      "TEST-SESSION-CLASSIFICATION",

    amountInMinorUnits: 15075,

    currency:
      PAYMENT_CURRENCY.BDT,

    customer: {
      name: "EcoLoop Test Customer",

      email: "customer@example.com",

      phone: "01700000000",

      address: "Test Collection Address",

      city: "Dhaka",

      postcode: "1200",
    },
  });

// =====================================
// Create Valid Gateway Response
// =====================================

const createValidResponse = () => ({
  status: "SUCCESS",

  sessionkey:
    "mock-session-classification-key",

  GatewayPageURL:
    `${sslcommerzConfig.baseUrl}/mock-checkout`,
});

// =====================================
// Assert Classified Gateway Error
// =====================================

const hasClassifiedError = (
  statusCode: number,
  classification: SSLCommerzErrorClassification,
  canReleaseReservation: boolean
) => {
  return (error: unknown): boolean => {
    assert.ok(
      error instanceof AppError
    );

    assert.ok(
      error instanceof SSLCommerzError
    );

    assert.equal(
      error.statusCode,
      statusCode
    );

    assert.equal(
      error.classification,
      classification
    );

    assert.equal(
      error.canReleaseReservation,
      canReleaseReservation
    );

    return true;
  };
};

// =====================================
// Run Session Classification Tests
// =====================================

const main = async (): Promise<void> => {
  const originalFetch =
    globalThis.fetch;

  const originalSuccessUrl =
    sslcommerzConfig.callbackUrls.success;

  const originalTimeout =
    sslcommerzConfig.requestTimeoutMs;

  let requestCount = 0;

  // =====================================
  // Mock JSON Gateway Response
  // =====================================

  const mockJsonResponse = (
    data: unknown
  ): void => {
    globalThis.fetch = async () => {
      requestCount++;

      return new Response(
        JSON.stringify(data),

        {
          status: 200,

          headers: {
            "Content-Type":
              "application/json",
          },
        }
      );
    };
  };

  // =====================================
  // Assert Local Session Failure
  // =====================================

  const assertLocalFailure = async (
    input: ISSLCommerzSessionInput,
    statusCode = 400
  ): Promise<void> => {
    const previousCount =
      requestCount;

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          input
        ),

      hasClassifiedError(
        statusCode,
        NOT_DISPATCHED,
        true
      )
    );

    assert.equal(
      requestCount,
      previousCount
    );
  };

  // =====================================
  // Assert Uncertain Gateway Response
  // =====================================

  const assertUncertainResponse = async (
    response: unknown
  ): Promise<void> => {
    mockJsonResponse(response);

    const previousCount =
      requestCount;

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          createValidInput()
        ),

      hasClassifiedError(
        502,
        UNCERTAIN_OUTCOME,
        false
      )
    );

    assert.equal(
      requestCount,
      previousCount + 1
    );
  };

  try {
    console.log(
      "Starting SSLCOMMERZ session classification tests..."
    );

    // =====================================
    // Test 1: Successful Session Creation
    // =====================================

    mockJsonResponse(
      createValidResponse()
    );

    const validInput =
      createValidInput();

    const result =
      await SSLCommerzService.createSession(
        validInput
      );

    assert.equal(
      result.transactionId,
      validInput.transactionId
    );

    assert.equal(
      result.gatewayStatus,
      "SUCCESS"
    );

    assert.equal(
      result.sessionKey,
      createValidResponse().sessionkey
    );

    assert.equal(
      result.gatewayPageUrl,
      createValidResponse().GatewayPageURL
    );

    assert.equal(requestCount, 1);

    console.log(
      "PASS 1: Successful session creation preserved"
    );

    // =====================================
    // Test 2: Amount Below Minimum
    // =====================================

    const minAmountInMinorUnits =
      CollectionFee.toMinorUnits(
        sslcommerzConfig.limits.minAmount
      );

    await assertLocalFailure({
      ...createValidInput(),

      amountInMinorUnits:
        minAmountInMinorUnits - 1,
    });

    console.log(
      "PASS 2: Amount below minimum classified as not dispatched"
    );

    // =====================================
    // Test 3: Amount Above Maximum
    // =====================================

    const maxAmountInMinorUnits =
      CollectionFee.toMinorUnits(
        sslcommerzConfig.limits.maxAmount
      );

    await assertLocalFailure({
      ...createValidInput(),

      amountInMinorUnits:
        maxAmountInMinorUnits + 1,
    });

    console.log(
      "PASS 3: Amount above maximum classified as not dispatched"
    );

    // =====================================
    // Test 4: Fractional Minor Units
    // =====================================

    await assertLocalFailure({
      ...createValidInput(),

      amountInMinorUnits: 15075.5,
    });

    console.log(
      "PASS 4: Fractional minor units classified as not dispatched"
    );

    // =====================================
    // Test 5: Invalid Transaction ID
    // =====================================

    await assertLocalFailure({
      ...createValidInput(),

      transactionId: "INVALID ID!",
    });

    console.log(
      "PASS 5: Invalid transaction ID classified as not dispatched"
    );

    // =====================================
    // Test 6: Invalid Customer Email
    // =====================================

    const invalidEmailInput =
      createValidInput();

    invalidEmailInput.customer.email =
      "invalid-email";

    await assertLocalFailure(
      invalidEmailInput
    );

    console.log(
      "PASS 6: Invalid customer email classified as not dispatched"
    );

    // =====================================
    // Test 7: Excessive Callback URL
    // =====================================

    sslcommerzConfig.callbackUrls.success =
      `https://example.com/${"a".repeat(300)}`;

    try {
      await assertLocalFailure(
        createValidInput(),
        500
      );
    } finally {
      sslcommerzConfig.callbackUrls.success =
        originalSuccessUrl;
    }

    console.log(
      "PASS 7: Invalid callback configuration classified as not dispatched"
    );

    // =====================================
    // Test 8: Verify No Local Dispatch
    // =====================================

    // Only Test 1 should have invoked fetch.

    assert.equal(requestCount, 1);

    console.log(
      "PASS 8: Local failures did not dispatch gateway requests"
    );

    // =====================================
    // Test 9: Invalid Response Structure
    // =====================================

    await assertUncertainResponse({
      unexpectedField: true,
    });

    console.log(
      "PASS 9: Invalid response structure classified as uncertain"
    );

    // =====================================
    // Test 10: Gateway FAILED Response
    // =====================================

    await assertUncertainResponse({
      status: "FAILED",

      failedreason:
        "Simulated gateway rejection",
    });

    console.log(
      "PASS 10: Unconfirmed gateway rejection classified as uncertain"
    );

    // =====================================
    // Test 11: Unknown Gateway Status
    // =====================================

    await assertUncertainResponse({
      ...createValidResponse(),

      status: "UNKNOWN_STATUS",
    });

    console.log(
      "PASS 11: Unknown gateway status classified as uncertain"
    );

    // =====================================
    // Test 12: Missing Session Key
    // =====================================

    await assertUncertainResponse({
      status: "SUCCESS",

      GatewayPageURL:
        createValidResponse().GatewayPageURL,
    });

    console.log(
      "PASS 12: Missing session key classified as uncertain"
    );

    // =====================================
    // Test 13: Excessive Session Key Length
    // =====================================

    await assertUncertainResponse({
      ...createValidResponse(),

      sessionkey: "a".repeat(501),
    });

    console.log(
      "PASS 13: Excessive session key length classified as uncertain"
    );

    // =====================================
    // Test 14: Missing Checkout URL
    // =====================================

    await assertUncertainResponse({
      status: "SUCCESS",

      sessionkey:
        "mock-session-key",
    });

    console.log(
      "PASS 14: Missing checkout URL classified as uncertain"
    );

    // =====================================
    // Test 15: Malformed Checkout URL
    // =====================================

    await assertUncertainResponse({
      ...createValidResponse(),

      GatewayPageURL:
        "invalid-checkout-url",
    });

    console.log(
      "PASS 15: Malformed checkout URL classified as uncertain"
    );

    // =====================================
    // Test 16: Untrusted Checkout Origin
    // =====================================

    await assertUncertainResponse({
      ...createValidResponse(),

      GatewayPageURL:
        "https://example.com/checkout",
    });

    console.log(
      "PASS 16: Untrusted checkout origin classified as uncertain"
    );

    // =====================================
    // Test 17: Insecure Checkout URL
    // =====================================

    const insecureCheckoutUrl =
      new URL(
        createValidResponse().GatewayPageURL
      );

    insecureCheckoutUrl.protocol =
      "http:";

    await assertUncertainResponse({
      ...createValidResponse(),

      GatewayPageURL:
        insecureCheckoutUrl.href,
    });

    console.log(
      "PASS 17: Insecure checkout URL classified as uncertain"
    );

    // =====================================
    // Test 18: Network Communication Failure
    // =====================================

    globalThis.fetch = async () => {
      requestCount++;

      throw new TypeError(
        "Simulated network failure"
      );
    };

    const beforeNetworkFailure =
      requestCount;

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          createValidInput()
        ),

      hasClassifiedError(
        502,
        UNCERTAIN_OUTCOME,
        false
      )
    );

    assert.equal(
      requestCount,
      beforeNetworkFailure + 1
    );

    console.log(
      "PASS 18: Network failure classification propagated correctly"
    );

    // =====================================
    // Test 19: Invalid JSON Response
    // =====================================

    globalThis.fetch = async () => {
      requestCount++;

      return new Response(
        "Invalid JSON",

        { status: 200 }
      );
    };

    const beforeInvalidJson =
      requestCount;

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          createValidInput()
        ),

      hasClassifiedError(
        502,
        UNCERTAIN_OUTCOME,
        false
      )
    );

    assert.equal(
      requestCount,
      beforeInvalidJson + 1
    );

    console.log(
      "PASS 19: Invalid JSON classification propagated correctly"
    );

    // =====================================
    // Test 20: Gateway Timeout
    // =====================================

    sslcommerzConfig.requestTimeoutMs = 20;

    globalThis.fetch = async (
      _url,
      options
    ) => {
      requestCount++;

      const signal = options?.signal;

      assert.ok(signal);

      return new Promise<Response>(
        (_resolve, reject) => {
          const handleAbort = () => {
            clearTimeout(watchdog);

            reject(
              signal.reason ??
                new Error("Request aborted")
            );
          };

          const watchdog = setTimeout(() => {
            signal.removeEventListener(
              "abort",
              handleAbort
            );

            reject(
              new Error(
                "Test timeout signal did not fire"
              )
            );
          }, 1000);

          if (signal.aborted) {
            handleAbort();
            return;
          }

          signal.addEventListener(
            "abort",
            handleAbort,
            { once: true }
          );
        }
      );
    };

    const beforeTimeout =
      requestCount;

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          createValidInput()
        ),

      hasClassifiedError(
        504,
        UNCERTAIN_OUTCOME,
        false
      )
    );

    assert.equal(
      requestCount,
      beforeTimeout + 1
    );

    console.log(
      "PASS 20: Gateway timeout classification propagated correctly"
    );

    // =====================================
    // Verify Total Mock Requests
    // =====================================

    assert.equal(
      requestCount,
      13
    );

    // =====================================
    // Test Summary
    // =====================================

    console.log(
      "\nAll 20 SSLCOMMERZ session classification tests passed."
    );

    console.log(
      `Total mocked gateway requests: ${requestCount}`
    );

    console.log(
      "No real gateway or database operations were performed."
    );
  } finally {
    // Restore original network implementation

    globalThis.fetch =
      originalFetch;

    // Restore original configuration

    sslcommerzConfig.callbackUrls.success =
      originalSuccessUrl;

    sslcommerzConfig.requestTimeoutMs =
      originalTimeout;
  }
};

// =====================================
// Execute Tests
// =====================================

main().catch((error: unknown) => {
  console.error(
    "SSLCOMMERZ session classification tests failed:",

    error instanceof Error
      ? error.message
      : "Unknown error"
  );

  process.exitCode = 1;
});
