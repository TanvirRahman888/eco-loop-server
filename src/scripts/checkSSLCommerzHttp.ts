
import assert from "node:assert/strict";

import sslcommerzConfig from "../config/sslcommerz.js";

import AppError from "../utils/AppError.js";

import SSLCommerzError, {
  SSL_COMMERZ_ERROR_CLASSIFICATION,
} from "../utils/SSLCommerzError.js";

import type {
  SSLCommerzErrorClassification,
} from "../utils/SSLCommerzError.js";

import {
  SSLCommerzHttp,
} from "../utils/sslcommerzHttp.js";

// =====================================
// Classified Error Assertion
// =====================================

const hasGatewayError = (
  statusCode: number,
  classification: SSLCommerzErrorClassification,
  canReleaseReservation: boolean
) => {
  return (error: unknown): boolean => {
    assert.ok(error instanceof AppError);

    assert.ok(error instanceof SSLCommerzError);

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
// Run Gateway HTTP Tests
// =====================================

const main = async (): Promise<void> => {
  const originalFetch = globalThis.fetch;

  const originalTimeout =
    sslcommerzConfig.requestTimeoutMs;

  const endpoint =
    sslcommerzConfig.endpoints.initiate;

  let requestCount = 0;

  try {
    console.log(
      "Starting SSLCOMMERZ HTTP classification tests..."
    );

    // =====================================
    // Mock Successful Gateway Response
    // =====================================

    globalThis.fetch = async () => {
      requestCount++;

      return new Response(
        JSON.stringify({
          status: "SUCCESS",
        }),

        { status: 200 }
      );
    };

    // =====================================
    // Test 1: Invalid Endpoint
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          "invalid-url",
          { method: "POST" }
        ),

      hasGatewayError(
        500,
        SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED,
        true
      )
    );

    console.log(
      "PASS 1: Invalid endpoint classified as not dispatched"
    );

    // =====================================
    // Test 2: Untrusted Origin
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          "https://example.com/api.php",
          { method: "POST" }
        ),

      hasGatewayError(
        500,
        SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED,
        true
      )
    );

    console.log(
      "PASS 2: Untrusted origin classified as not dispatched"
    );

    // =====================================
    // Test 3: Insecure HTTP Endpoint
    // =====================================

    const insecureUrl = new URL(endpoint);

    insecureUrl.protocol = "http:";

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          insecureUrl.href,
          { method: "POST" }
        ),

      hasGatewayError(
        500,
        SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED,
        true
      )
    );

    console.log(
      "PASS 3: Insecure endpoint classified as not dispatched"
    );

    // =====================================
    // Test 4: Unsupported Endpoint Path
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          `${sslcommerzConfig.baseUrl}/unsupported`,
          { method: "POST" }
        ),

      hasGatewayError(
        500,
        SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED,
        true
      )
    );

    console.log(
      "PASS 4: Unsupported endpoint classified as not dispatched"
    );

    // =====================================
    // Test 5: Request Preparation Failure
    // =====================================

    sslcommerzConfig.requestTimeoutMs = -1;

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          endpoint,
          { method: "POST" }
        ),

      hasGatewayError(
        500,
        SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED,
        true
      )
    );

    sslcommerzConfig.requestTimeoutMs =
      originalTimeout;

    console.log(
      "PASS 5: Request preparation failure classified correctly"
    );

    // =====================================
    // Test 6: No Network Dispatch
    // =====================================

    assert.equal(requestCount, 0);

    console.log(
      "PASS 6: Pre-dispatch failures made no network requests"
    );

    // =====================================
    // Test 7: Successful HTTP Response
    // =====================================

    const result =
      await SSLCommerzHttp.request(
        endpoint,
        { method: "POST" }
      );

    assert.deepEqual(result, {
      status: "SUCCESS",
    });

    assert.equal(requestCount, 1);

    console.log(
      "PASS 7: Successful HTTP response preserved"
    );

    // =====================================
    // Test 8: Unsuccessful HTTP Response
    // =====================================

    globalThis.fetch = async () =>
      new Response(
        "Service unavailable",
        { status: 503 }
      );

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          endpoint,
          { method: "POST" }
        ),

      hasGatewayError(
        502,
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME,
        false
      )
    );

    console.log(
      "PASS 8: HTTP failure classified as uncertain"
    );

    // =====================================
    // Test 9: Invalid JSON Response
    // =====================================

    globalThis.fetch = async () =>
      new Response(
        "Invalid JSON",
        { status: 200 }
      );

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          endpoint,
          { method: "POST" }
        ),

      hasGatewayError(
        502,
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME,
        false
      )
    );

    console.log(
      "PASS 9: Invalid JSON classified as uncertain"
    );

    // =====================================
    // Test 10: Network Failure
    // =====================================

    globalThis.fetch = async () => {
      throw new TypeError(
        "Simulated network failure"
      );
    };

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          endpoint,
          { method: "POST" }
        ),

      hasGatewayError(
        502,
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME,
        false
      )
    );

    console.log(
      "PASS 10: Network failure classified as uncertain"
    );

    // =====================================
    // Test 11: Gateway Request Timeout
    // =====================================

    sslcommerzConfig.requestTimeoutMs = 20;

    globalThis.fetch = async (
      _url,
      options
    ) => {
      const signal = options?.signal;

      assert.ok(signal);

      return new Promise<Response>(
        (_resolve, reject) => {
          // Keep the event loop alive while
          // waiting for the timeout signal.

          const watchdog = setTimeout(() => {
            reject(
              new Error(
                "Test timeout signal did not fire"
              )
            );
          }, 1000);

          const handleAbort = () => {
            clearTimeout(watchdog);

            reject(
              signal.reason ??
                new Error("Request aborted")
            );
          };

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

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          endpoint,
          { method: "POST" }
        ),

      hasGatewayError(
        504,
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME,
        false
      )
    );

    sslcommerzConfig.requestTimeoutMs =
      originalTimeout;

    console.log(
      "PASS 11: Gateway timeout classified as uncertain"
    );

    // =====================================
    // Test 12: Unsafe Error Classification
    // After Dispatch
    // =====================================

    globalThis.fetch = async () => {
      throw new SSLCommerzError(
        500,
        "Simulated incorrectly classified error",
        SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
      );
    };

    await assert.rejects(
      () =>
        SSLCommerzHttp.request(
          endpoint,
          { method: "POST" }
        ),

      hasGatewayError(
        502,
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME,
        false
      )
    );

    console.log(
      "PASS 12: Unsafe post-dispatch classification prevented"
    );

    // =====================================
    // Test Summary
    // =====================================

    console.log(
      "\nAll 12 SSLCOMMERZ HTTP classification tests passed."
    );

    console.log(
      "No real gateway or database operations were performed."
    );
  } finally {
    globalThis.fetch = originalFetch;

    sslcommerzConfig.requestTimeoutMs =
      originalTimeout;
  }
};

// =====================================
// Execute Tests
// =====================================

main().catch((error: unknown) => {
  console.error(
    "SSLCOMMERZ HTTP classification tests failed:",

    error instanceof Error
      ? error.message
      : "Unknown error"
  );

  process.exitCode = 1;
});
