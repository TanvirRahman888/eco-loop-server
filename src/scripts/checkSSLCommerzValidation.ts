
import assert from "node:assert/strict";

import sslcommerzConfig from "../config/sslcommerz.js";

import {
  SSLCommerzService,
} from "../services/sslcommerz.service.js";

import {
  generateTransactionId,
} from "../utils/generateTransactionId.js";

import AppError from "../utils/AppError.js";

// =====================================
// Test Transaction Information
// =====================================

const transactionId =
  generateTransactionId();

const validationId =
  "mock-validation-id";

const validResponse = {
  APIConnect: "DONE",

  status: "VALID",

  tran_id: transactionId,

  val_id: validationId,

  amount: "150.75",

  currency: "BDT",

  store_amount: "147.00",

  bank_tran_id:
    "mock-bank-transaction-id",

  card_type:
    "MOCK_PAYMENT_METHOD",

  tran_date:
    "2026-12-24 10:00:00",

  risk_level: "0",

  risk_title: "Safe",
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
// Execute Validation Tests
// =====================================

const main = async (): Promise<void> => {
  const originalFetch =
    globalThis.fetch;

  let requestCount = 0;

  try {
    console.log(
      "Starting SSLCOMMERZ validation tests..."
    );

    // =====================================
    // Test 1: Successful Validation
    // =====================================

    globalThis.fetch = async (
      requestUrl,
      options
    ) => {
      requestCount++;

      const url = new URL(
        String(requestUrl)
      );

      const endpoint = new URL(
        sslcommerzConfig.endpoints.validate
      );

      assert.equal(
        url.origin,
        endpoint.origin
      );

      assert.equal(
        url.pathname,
        endpoint.pathname
      );

      assert.equal(
        options?.method,
        "GET"
      );

      assert.equal(
        url.searchParams.get("val_id"),
        validationId
      );

      assert.ok(
        url.searchParams.get("store_id") ===
        sslcommerzConfig.storeId
      );

      assert.ok(
        url.searchParams.get("store_passwd") ===
        sslcommerzConfig.storePassword
      );

      assert.equal(
        url.searchParams.get("format"),
        "json"
      );

      return new Response(
        JSON.stringify(validResponse),

        { status: 200 }
      );
    };

    const result =
      await SSLCommerzService.validatePayment({
        validationId,
      });

    assert.deepEqual(result, {
      gatewayStatus: "VALID",

      transactionId,

      validationId,

      amountInMinorUnits: 15075,

      currency: "BDT",

      bankTransactionId:
        "mock-bank-transaction-id",

      paymentMethod:
        "MOCK_PAYMENT_METHOD",

      transactionDate:
        "2026-12-24 10:00:00",

      riskLevel: "0",

      riskTitle: "Safe",
    });

    console.log(
      "PASS 1: Successful payment validation"
    );

    // =====================================
    // Test 2: Empty Validation ID
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzService.validatePayment({
          validationId: "",
        }),

      hasStatusCode(400)
    );

    assert.equal(
      requestCount,
      1
    );

    console.log(
      "PASS 2: Empty validation ID rejected"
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

    const validate = () =>
      SSLCommerzService.validatePayment({
        validationId,
      });

    // =====================================
    // Test 3: VALIDATED Status
    // =====================================

    mockResponse({
      ...validResponse,

      status: "VALIDATED",
    });

    assert.equal(
      (await validate()).gatewayStatus,
      "VALIDATED"
    );

    console.log(
      "PASS 3: VALIDATED status accepted"
    );

    // =====================================
    // Test 4: Numeric Amount
    // =====================================

    mockResponse({
      ...validResponse,

      amount: 150.75,
    });

    assert.equal(
      (await validate()).amountInMinorUnits,
      15075
    );

    console.log(
      "PASS 4: Numeric amount normalized"
    );

    // =====================================
    // Test 5: Numeric Risk Level
    // =====================================

    mockResponse({
      ...validResponse,

      risk_level: 0,
    });

    assert.equal(
      (await validate()).riskLevel,
      "0"
    );

    console.log(
      "PASS 5: Numeric risk level normalized"
    );

    // =====================================
    // Test 6: Mismatched Validation ID
    // =====================================

    mockResponse({
      ...validResponse,

      val_id: "different-validation-id",
    });

    await assert.rejects(
      validate,

      hasStatusCode(502)
    );

    console.log(
      "PASS 6: Mismatched validation ID rejected"
    );

    // =====================================
    // Test 7: Missing Transaction ID
    // =====================================

    mockResponse({
      ...validResponse,

      tran_id: undefined,
    });

    await assert.rejects(
      validate,

      hasStatusCode(502)
    );

    console.log(
      "PASS 7: Missing transaction ID rejected"
    );

    // =====================================
    // Test 8: Missing Amount
    // =====================================

    mockResponse({
      ...validResponse,

      amount: undefined,
    });

    await assert.rejects(
      validate,

      hasStatusCode(502)
    );

    console.log(
      "PASS 8: Missing amount rejected"
    );

    // =====================================
    // Test 9: Invalid Amount Precision
    // =====================================

    mockResponse({
      ...validResponse,

      amount: "150.755",
    });

    await assert.rejects(
      validate,

      hasStatusCode(502)
    );

    console.log(
      "PASS 9: Invalid amount precision rejected"
    );

    // =====================================
    // Test 10: Missing Currency
    // =====================================

    mockResponse({
      ...validResponse,

      currency: undefined,
    });

    await assert.rejects(
      validate,

      hasStatusCode(502)
    );

    console.log(
      "PASS 10: Missing currency rejected"
    );

    // =====================================
    // Test 11: Missing Risk Level
    // =====================================

    mockResponse({
      ...validResponse,

      risk_level: undefined,
    });

    await assert.rejects(
      validate,

      hasStatusCode(502)
    );

    console.log(
      "PASS 11: Missing risk level rejected"
    );

    // =====================================
    // Test 12: High-Risk Transaction
    // =====================================

    mockResponse({
      ...validResponse,

      risk_level: "1",

      risk_title: "Risky",
    });

    const riskyResult =
      await validate();

    assert.equal(
      riskyResult.riskLevel,
      "1"
    );

    console.log(
      "PASS 12: High-risk information preserved"
    );

    // =====================================
    // Test 13: Failed Gateway Status
    // =====================================

    mockResponse({
      status: "FAILED",
    });

    const failedResult =
      await validate();

    assert.equal(
      failedResult.gatewayStatus,
      "FAILED"
    );

    assert.equal(
      failedResult.amountInMinorUnits,
      null
    );

    console.log(
      "PASS 13: Failed transaction normalized"
    );

    // =====================================
    // Test 14: API Connection Failure
    // =====================================

    mockResponse({
      ...validResponse,

      APIConnect: "FAILED",
    });

    await assert.rejects(
      validate,

      hasStatusCode(502)
    );

    console.log(
      "PASS 14: API connection failure rejected"
    );

    // =====================================
    // Test 15: Invalid Response Structure
    // =====================================

    mockResponse({
      unexpectedField: true,
    });

    await assert.rejects(
      validate,

      hasStatusCode(502)
    );

    console.log(
      "PASS 15: Invalid response structure rejected"
    );

    // =====================================
    // Test 16: Settlement Amount Excluded
    // =====================================

    mockResponse({
      ...validResponse,

      amount: "150.75",

      store_amount: "140.00",
    });

    assert.equal(
      (await validate()).amountInMinorUnits,
      15075
    );

    console.log(
      "PASS 16: Customer amount used instead of settlement amount"
    );

    console.log(
      "\nAll 16 SSLCOMMERZ validation tests passed."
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
    "SSLCOMMERZ validation tests failed:",

    error
  );

  process.exitCode = 1;
});
