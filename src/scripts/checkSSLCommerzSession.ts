
import assert from "node:assert/strict";

import sslcommerzConfig from "../config/sslcommerz.js";

import type {
  ISSLCommerzSessionInput,
} from "../interfaces/sslcommerz.interface.js";

import {
  SSLCommerzService,
} from "../services/sslcommerz.service.js";

import {
  generateTransactionId,
} from "../utils/generateTransactionId.js";

import AppError from "../utils/AppError.js";

// =====================================
// Test Session Input
// =====================================

const input: ISSLCommerzSessionInput = {
  transactionId:
    generateTransactionId(),

  requestNumber:
    "REQ-TEST-001",

  amountInMinorUnits:
    15075,

  currency:
    "BDT",

  customer: {
    name:
      "Test Customer",

    email:
      "customer@example.com",

    phone:
      "01700000000",

    address:
      "Test pickup address",

    city:
      "Dhaka",

    postcode:
      "1207",
  },
};

// =====================================
// Mock Gateway Response
// =====================================

const validResponse = {
  status: "SUCCESS",

  sessionkey: "mock-session-key",

  GatewayPageURL:
    `${sslcommerzConfig.baseUrl}/mock-checkout`,
};

// =====================================
// Application Error Assertion
// =====================================

const hasStatusCode = (
  statusCode: number
) => {
  return (error: unknown): boolean => {
    return (
      error instanceof AppError &&
      error.statusCode === statusCode
    );
  };
};

// =====================================
// Run Essential Session Tests
// =====================================

const main = async (): Promise<void> => {
  const originalFetch =
    globalThis.fetch;

  let requestCount = 0;

  try {
    console.log(
      "Starting SSLCOMMERZ session tests..."
    );

    // =====================================
    // Test 1: Successful Session Creation
    // =====================================

    globalThis.fetch = async (
      requestUrl,
      options
    ) => {
      requestCount++;

      assert.equal(
        String(requestUrl),
        sslcommerzConfig.endpoints.initiate
      );

      assert.equal(
        options?.method,
        "POST"
      );

      assert.equal(
        options?.redirect,
        "error"
      );

      const params =
        new URLSearchParams(
          String(options?.body)
        );

      // Check credentials without
      // printing their actual values.
      assert.ok(
        params.get("store_id") ===
        sslcommerzConfig.storeId
      );

      assert.ok(
        params.get("store_passwd") ===
        sslcommerzConfig.storePassword
      );

      assert.equal(
        params.get("total_amount"),
        "150.75"
      );

      assert.equal(
        params.get("currency"),
        "BDT"
      );

      assert.equal(
        params.get("tran_id"),
        input.transactionId
      );

      assert.equal(
        params.get("shipping_method"),
        "NO"
      );

      assert.equal(
        params.get("product_profile"),
        "general"
      );

      assert.equal(
        params.get("value_a"),
        input.requestNumber
      );

      assert.equal(
        params.get("success_url"),
        sslcommerzConfig.callbackUrls.success
      );

      assert.equal(
        params.get("fail_url"),
        sslcommerzConfig.callbackUrls.fail
      );

      assert.equal(
        params.get("cancel_url"),
        sslcommerzConfig.callbackUrls.cancel
      );

      assert.equal(
        params.get("ipn_url"),
        sslcommerzConfig.callbackUrls.ipn
      );

      return new Response(
        JSON.stringify(validResponse),

        { status: 200 }
      );
    };

    const result =
      await SSLCommerzService.createSession(
        input
      );

    assert.deepEqual(result, {
      transactionId:
        input.transactionId,

      sessionKey:
        "mock-session-key",

      gatewayPageUrl:
        validResponse.GatewayPageURL,

      gatewayStatus:
        "SUCCESS",
    });

    console.log(
      "PASS 1: Successful session creation"
    );

    // =====================================
    // Test 2: Amount Below Minimum
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzService.createSession({
          ...input,

          amountInMinorUnits: 999,
        }),

      hasStatusCode(400)
    );

    console.log(
      "PASS 2: Amount below minimum rejected"
    );

    // =====================================
    // Test 3: Amount Above Maximum
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzService.createSession({
          ...input,

          amountInMinorUnits: 50000001,
        }),

      hasStatusCode(400)
    );

    console.log(
      "PASS 3: Amount above maximum rejected"
    );

    // =====================================
    // Test 4: Fractional Minor Units
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzService.createSession({
          ...input,

          amountInMinorUnits: 15075.5,
        }),

      hasStatusCode(400)
    );

    console.log(
      "PASS 4: Fractional minor units rejected"
    );

    // =====================================
    // Test 5: Invalid Transaction ID
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzService.createSession({
          ...input,

          transactionId:
            "A".repeat(31),
        }),

      hasStatusCode(400)
    );

    console.log(
      "PASS 5: Invalid transaction ID rejected"
    );

    // =====================================
    // Test 6: Invalid Customer Email
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzService.createSession({
          ...input,

          customer: {
            ...input.customer,

            email: "invalid-email",
          },
        }),

      hasStatusCode(400)
    );

    console.log(
      "PASS 6: Invalid customer email rejected"
    );

    // Invalid inputs must not contact
    // the payment gateway.
    assert.equal(
      requestCount,
      1
    );

    // =====================================
    // Mock Response Helper
    // =====================================

    const mockResponse = (
      payload: unknown
    ): void => {
      globalThis.fetch = async () =>
        new Response(
          JSON.stringify(payload),

          { status: 200 }
        );
    };

    // =====================================
    // Test 7: Gateway Failure Response
    // =====================================

    mockResponse({
      status: "FAILED",

      failedreason:
        "Simulated gateway failure",
    });

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          input
        ),

      hasStatusCode(502)
    );

    console.log(
      "PASS 7: Gateway failure handled"
    );

    // =====================================
    // Test 8: Missing Session Key
    // =====================================

    mockResponse({
      ...validResponse,

      sessionkey: "",
    });

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          input
        ),

      hasStatusCode(502)
    );

    console.log(
      "PASS 8: Missing session key rejected"
    );

    // =====================================
    // Test 9: Missing Checkout URL
    // =====================================

    mockResponse({
      ...validResponse,

      GatewayPageURL: "",
    });

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          input
        ),

      hasStatusCode(502)
    );

    console.log(
      "PASS 9: Missing checkout URL rejected"
    );

    // =====================================
    // Test 10: Untrusted Checkout Origin
    // =====================================

    mockResponse({
      ...validResponse,

      GatewayPageURL:
        "https://example.com/checkout",
    });

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          input
        ),

      hasStatusCode(502)
    );

    console.log(
      "PASS 10: Untrusted checkout URL rejected"
    );

    // =====================================
    // Test 11: Insecure Checkout URL
    // =====================================

    const insecureUrl = new URL(
      validResponse.GatewayPageURL
    );

    insecureUrl.protocol = "http:";

    mockResponse({
      ...validResponse,

      GatewayPageURL:
        insecureUrl.href,
    });

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          input
        ),

      hasStatusCode(502)
    );

    console.log(
      "PASS 11: Insecure checkout URL rejected"
    );

    // =====================================
    // Test 12: Invalid Response Structure
    // =====================================

    mockResponse({
      unexpectedField: true,
    });

    await assert.rejects(
      () =>
        SSLCommerzService.createSession(
          input
        ),

      hasStatusCode(502)
    );

    console.log(
      "PASS 12: Invalid response structure rejected"
    );

    console.log(
      "\nAll 12 SSLCOMMERZ session tests passed."
    );
  } finally {
    globalThis.fetch =
      originalFetch;
  }
};

// =====================================
// Execute Tests
// =====================================

main().catch((error: unknown) => {
  console.error(
    "SSLCOMMERZ session tests failed:",

    error
  );

  process.exitCode = 1;
});
