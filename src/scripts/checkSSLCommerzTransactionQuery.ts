
import assert from "node:assert/strict";

import sslcommerzConfig from "../config/sslcommerz.js";

import type {
  SSLCommerzTransactionQueryInput,
} from "../interfaces/sslcommerz.interface.js";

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

const sessionKey =
  "mock-session-key";

const validTransaction = {
  status: "VALID",

  tran_id: transactionId,

  val_id: "mock-validation-id",

  amount: "150.75",

  currency: "BDT",

  risk_level: "0",
};

const validResponse = {
  APIConnect: "DONE",

  no_of_trans_found: "1",

  element: [
    validTransaction,
  ],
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
// Execute Transaction Query Tests
// =====================================

const main = async (): Promise<void> => {
  const originalFetch =
    globalThis.fetch;

  let requestCount = 0;

  try {
    console.log(
      "Starting SSLCOMMERZ transaction query tests..."
    );

    // =====================================
    // Test 1: Query by Transaction ID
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
        sslcommerzConfig
          .endpoints
          .transactionQuery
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
        url.searchParams.get("tran_id"),
        transactionId
      );

      assert.equal(
        url.searchParams.has("sessionkey"),
        false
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

    const transactionResult =
      await SSLCommerzService
        .queryTransaction({
          transactionId,
        });

    assert.equal(
      transactionResult.transactionCount,
      1
    );

    assert.equal(
      transactionResult
        .transactions[0]
        .transactionId,
      transactionId
    );

    assert.equal(
      transactionResult
        .transactions[0]
        .amountInMinorUnits,
      15075
    );

    console.log(
      "PASS 1: Query by transaction ID"
    );

    // =====================================
    // Test 2: Query by Session Key
    // =====================================

    globalThis.fetch = async (
      requestUrl,
      options
    ) => {
      requestCount++;

      const url = new URL(
        String(requestUrl)
      );

      assert.equal(
        options?.method,
        "GET"
      );

      assert.equal(
        url.searchParams.get("sessionkey"),
        sessionKey
      );

      assert.equal(
        url.searchParams.has("tran_id"),
        false
      );

      return new Response(
        JSON.stringify(validResponse),

        { status: 200 }
      );
    };

    const sessionResult =
      await SSLCommerzService
        .queryTransaction({
          sessionKey,
        });

    assert.equal(
      sessionResult.transactionCount,
      1
    );

    console.log(
      "PASS 2: Query by session key"
    );

    // =====================================
    // Test 3: Empty Transaction ID
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzService.queryTransaction({
          transactionId: "",
        }),

      hasStatusCode(400)
    );

    console.log(
      "PASS 3: Empty transaction ID rejected"
    );

    // =====================================
    // Test 4: Empty Session Key
    // =====================================

    await assert.rejects(
      () =>
        SSLCommerzService.queryTransaction({
          sessionKey: "",
        }),

      hasStatusCode(400)
    );

    console.log(
      "PASS 4: Empty session key rejected"
    );

    // =====================================
    // Test 5: Both Query References
    // =====================================

    const ambiguousInput = {
      transactionId,

      sessionKey,
    } as unknown as SSLCommerzTransactionQueryInput;

    await assert.rejects(
      () =>
        SSLCommerzService.queryTransaction(
          ambiguousInput
        ),

      hasStatusCode(400)
    );

    console.log(
      "PASS 5: Ambiguous query rejected"
    );

    // =====================================
    // Test 6: Missing Query Reference
    // =====================================

    const emptyInput =
      {} as SSLCommerzTransactionQueryInput;

    await assert.rejects(
      () =>
        SSLCommerzService.queryTransaction(
          emptyInput
        ),

      hasStatusCode(400)
    );

    console.log(
      "PASS 6: Missing query reference rejected"
    );

    // Invalid inputs must not make
    // additional gateway requests.
    assert.equal(
      requestCount,
      2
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

    const query = () =>
      SSLCommerzService.queryTransaction({
        transactionId,
      });

    // =====================================
    // Test 7: No Transactions Found
    // =====================================

    mockResponse({
      APIConnect: "DONE",

      no_of_trans_found: "0",

      element: [],
    });

    const emptyResult =
      await query();

    assert.equal(
      emptyResult.transactionCount,
      0
    );

    assert.deepEqual(
      emptyResult.transactions,
      []
    );

    console.log(
      "PASS 7: Empty transaction result accepted"
    );

    // =====================================
    // Test 8: Numeric Transaction Count
    // =====================================

    mockResponse({
      ...validResponse,

      no_of_trans_found: 1,
    });

    assert.equal(
      (await query()).transactionCount,
      1
    );

    console.log(
      "PASS 8: Numeric transaction count accepted"
    );

    // =====================================
    // Test 9: Multiple Transactions
    // =====================================

    mockResponse({
      APIConnect: "DONE",

      no_of_trans_found: "2",

      element: [
        validTransaction,

        {
          ...validTransaction,

          val_id:
            "second-validation-id",
        },
      ],
    });

    const multipleResult =
      await query();

    assert.equal(
      multipleResult.transactionCount,
      2
    );

    assert.equal(
      multipleResult.transactions.length,
      2
    );

    console.log(
      "PASS 9: Multiple transactions preserved"
    );

    // =====================================
    // Test 10: Inconsistent Transaction Count
    // =====================================

    mockResponse({
      ...validResponse,

      no_of_trans_found: "2",
    });

    await assert.rejects(
      query,

      hasStatusCode(502)
    );

    console.log(
      "PASS 10: Inconsistent count rejected"
    );

    // =====================================
    // Test 11: Missing Transaction Count
    // =====================================

    mockResponse({
      APIConnect: "DONE",

      element: [],
    });

    await assert.rejects(
      query,

      hasStatusCode(502)
    );

    console.log(
      "PASS 11: Missing count rejected"
    );

    // =====================================
    // Test 12: Invalid Transaction Count
    // =====================================

    mockResponse({
      ...validResponse,

      no_of_trans_found: "-1",
    });

    await assert.rejects(
      query,

      hasStatusCode(502)
    );

    console.log(
      "PASS 12: Invalid count rejected"
    );

    // =====================================
    // Test 13: API Connection Failure
    // =====================================

    mockResponse({
      ...validResponse,

      APIConnect: "FAILED",
    });

    await assert.rejects(
      query,

      hasStatusCode(502)
    );

    console.log(
      "PASS 13: API connection failure rejected"
    );

    // =====================================
    // Test 14: Mismatched Transaction ID
    // =====================================

    mockResponse({
      ...validResponse,

      element: [
        {
          ...validTransaction,

          tran_id:
            generateTransactionId(),
        },
      ],
    });

    await assert.rejects(
      query,

      hasStatusCode(502)
    );

    console.log(
      "PASS 14: Mismatched transaction rejected"
    );

    // =====================================
    // Test 15: Pending Transaction
    // =====================================

    mockResponse({
      APIConnect: "DONE",

      no_of_trans_found: "1",

      element: [
        {
          status: "PENDING",

          tran_id: transactionId,
        },
      ],
    });

    const pendingResult =
      await query();

    assert.equal(
      pendingResult
        .transactions[0]
        .gatewayStatus,
      "PENDING"
    );

    console.log(
      "PASS 15: Pending transaction preserved"
    );

    // =====================================
    // Test 16: Incomplete Successful Transaction
    // =====================================

    mockResponse({
      ...validResponse,

      element: [
        {
          ...validTransaction,

          val_id: undefined,
        },
      ],
    });

    await assert.rejects(
      query,

      hasStatusCode(502)
    );

    console.log(
      "PASS 16: Incomplete successful transaction rejected"
    );

    // =====================================
    // Test 17: Gateway Error Response
    // =====================================

    mockResponse({
      ...validResponse,

      error:
        "Simulated gateway error",
    });

    await assert.rejects(
      query,

      hasStatusCode(502)
    );

    console.log(
      "PASS 17: Gateway error response rejected"
    );

    // =====================================
    // Test 18: Invalid Response Structure
    // =====================================

    mockResponse({
      unexpectedField: true,
    });

    await assert.rejects(
      query,

      hasStatusCode(502)
    );

    console.log(
      "PASS 18: Invalid response structure rejected"
    );

    console.log(
      "\nAll 18 SSLCOMMERZ transaction query tests passed."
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
    "SSLCOMMERZ transaction query tests failed:",

    error
  );

  process.exitCode = 1;
});
