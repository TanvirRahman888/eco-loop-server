
import assert from "node:assert/strict";

import sslcommerzConfig from "../config/sslcommerz.js";

import {
  PAYMENT_CURRENCY,
} from "../constants/payment.js";

import {
  SSLCommerzService,
} from "../services/sslcommerz.service.js";

import {
  generateTransactionId,
} from "../utils/generateTransactionId.js";

import type {
  ISSLCommerzSessionInput,
} from "../interfaces/sslcommerz.interface.js";

import AppError from "../utils/AppError.js";

// =====================================
// Execute Real Sandbox Session Test
// =====================================

const main = async (): Promise<void> => {
  console.log(
    "Starting real SSLCOMMERZ sandbox testing..."
  );

  // =====================================
  // Test 1: Sandbox Safety Check
  // =====================================

  assert.equal(
    sslcommerzConfig.isLive,
    false,
    "Live mode is not allowed for sandbox testing"
  );

  assert.equal(
    sslcommerzConfig.baseUrl,
    "https://sandbox.sslcommerz.com"
  );

  assert.ok(
    sslcommerzConfig.storeId
  );

  assert.ok(
    sslcommerzConfig.storePassword
  );

  console.log(
    "PASS 1: Sandbox configuration verified"
  );

  // =====================================
  // Prepare Sandbox Transaction
  // =====================================

  const transactionId =
    generateTransactionId();

  const input: ISSLCommerzSessionInput = {
    transactionId,

    requestNumber:
      `SANDBOX-${Date.now()}`,

    amountInMinorUnits:
      15075,

    currency:
      PAYMENT_CURRENCY.BDT,

    customer: {
      name:
        "EcoLoop Sandbox Customer",

      email:
        "sandbox@example.com",

      phone:
        "01700000000",

      address:
        "Sandbox Test Address, Dhaka",

      city:
        "Dhaka",

      postcode:
        "1200",
    },
  };

  console.log(
    "\nSandbox transaction information:"
  );

  console.dir({
    transactionId,

    requestNumber:
      input.requestNumber,

    amount:
      "150.75 BDT",

    currency:
      input.currency,
  });

  // =====================================
  // Test 2: Real Payment Session Creation
  // =====================================

  console.log(
    "\nRequesting payment session from SSLCOMMERZ..."
  );

  const session =
    await SSLCommerzService.createSession(
      input
    );

  assert.equal(
    session.gatewayStatus,
    "SUCCESS"
  );

  assert.equal(
    session.transactionId,
    transactionId
  );

  assert.ok(
    session.sessionKey
  );

  console.log(
    "PASS 2: Real sandbox session created"
  );

  // =====================================
  // Test 3: Hosted Checkout URL
  // =====================================

  const checkoutUrl =
    new URL(session.gatewayPageUrl);

  assert.equal(
    checkoutUrl.protocol,
    "https:"
  );

  assert.equal(
    checkoutUrl.origin,
    new URL(
      sslcommerzConfig.baseUrl
    ).origin
  );

  console.log(
    "PASS 3: Hosted checkout URL verified"
  );

  // =====================================
  // Display Safe Session Information
  // =====================================

  console.log(
    "\nSandbox session result:"
  );

  console.dir({
    transactionId:
      session.transactionId,

    gatewayStatus:
      session.gatewayStatus,

    sessionKeyReceived:
      Boolean(session.sessionKey),

    checkoutOrigin:
      checkoutUrl.origin,

    checkoutUrlReceived:
      Boolean(session.gatewayPageUrl),
  });

  // =====================================
  // Local Checkout URL
  // =====================================

  console.log(
    "\nHosted checkout URL (local use only):"
  );

  console.log(
    session.gatewayPageUrl
  );

  console.log(
    "\nAll 3 sandbox session tests passed."
  );

  console.log(
    "No database records were created."
  );
};

// =====================================
// Execute Sandbox Test
// =====================================

main().catch((error: unknown) => {
  if (error instanceof AppError) {
    console.error(
      "Sandbox test failed:",
      {
        statusCode:
          error.statusCode,

        message:
          error.message,
      }
    );
  } else {
    console.error(
      "Sandbox test failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );
  }

  process.exitCode = 1;
});
