
import assert from "node:assert/strict";

import sslcommerzConfig from "../config/sslcommerz.js";

import {
  PAYMENT_CURRENCY,
} from "../constants/payment.js";

import {
  SSLCommerzService,
} from "../services/sslcommerz.service.js";

import {
  isSuccessfulGatewayStatus,
} from "../utils/normalizeSSLCommerzTransaction.js";

import AppError from "../utils/AppError.js";

// =====================================
// Execute Real Sandbox Payment Validation
// =====================================

const main = async (): Promise<void> => {
  console.log(
    "Starting real SSLCOMMERZ payment validation..."
  );

  // =====================================
  // Sandbox Safety Verification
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

  console.log(
    "PASS 1: Sandbox configuration verified"
  );

  // =====================================
  // Read Expected Transaction Information
  // =====================================

  const transactionId =
    process.argv[2]?.trim();

  const expectedAmountInput =
    process.argv[3]?.trim();

  if (
    !transactionId ||
    !expectedAmountInput ||
    !/^\d+$/.test(expectedAmountInput)
  ) {
    throw new AppError(
      400,
      "Provide a transaction ID and expected amount in minor units"
    );
  }

  const expectedAmountInMinorUnits =
    Number(expectedAmountInput);

  if (
    !Number.isSafeInteger(
      expectedAmountInMinorUnits
    ) ||
    expectedAmountInMinorUnits <= 0
  ) {
    throw new AppError(
      400,
      "Expected amount must be a positive safe integer"
    );
  }

  console.log(
    "\nTransaction information:"
  );

  console.dir({
    transactionId,
    expectedAmountInMinorUnits,
    expectedCurrency:
      PAYMENT_CURRENCY.BDT,
  });

  // =====================================
  // Query Transaction
  // =====================================

  const queryResult =
    await SSLCommerzService.queryTransaction({
      transactionId,
    });

  assert.equal(
    queryResult.apiConnect,
    "DONE"
  );

  assert.equal(
    queryResult.transactionCount,
    1,
    "Expected exactly one transaction"
  );

  assert.equal(
    queryResult.transactions.length,
    1
  );

  console.log(
    "PASS 2: Real gateway transaction retrieved"
  );

  const transaction =
    queryResult.transactions[0];

  assert.ok(transaction);

  // =====================================
  // Verify Transaction Inquiry Result
  // =====================================

  assert.equal(
    transaction.transactionId,
    transactionId
  );

  assert.ok(
    isSuccessfulGatewayStatus(
      transaction.gatewayStatus
    ),
    "Gateway transaction is not successful"
  );

  assert.equal(
    transaction.amountInMinorUnits,
    expectedAmountInMinorUnits
  );

  assert.equal(
    transaction.currency,
    PAYMENT_CURRENCY.BDT
  );

  assert.equal(
    transaction.riskLevel,
    "0"
  );

  console.log(
    "PASS 3: Transaction inquiry information verified"
  );

  // =====================================
  // Retrieve Validation Reference
  // =====================================

  const validationId =
    transaction.validationId;

  assert.ok(
    validationId,
    "Gateway did not return a validation ID"
  );

  console.log(
    "PASS 4: Validation reference received"
  );

  // =====================================
  // Independently Validate Payment
  // =====================================

  const validationResult =
    await SSLCommerzService.validatePayment({
      validationId,
    });

  assert.ok(
    isSuccessfulGatewayStatus(
      validationResult.gatewayStatus
    ),
    "Independent payment validation was unsuccessful"
  );

  console.log(
    "PASS 5: Independent gateway validation successful"
  );

  // =====================================
  // Verify Transaction Identity
  // =====================================

  assert.equal(
    validationResult.transactionId,
    transactionId
  );

  assert.equal(
    validationResult.validationId,
    validationId
  );

  console.log(
    "PASS 6: Transaction and validation references matched"
  );

  // =====================================
  // Verify Amount and Currency
  // =====================================

  assert.equal(
    validationResult.amountInMinorUnits,
    expectedAmountInMinorUnits
  );

  assert.equal(
    validationResult.currency,
    PAYMENT_CURRENCY.BDT
  );

  console.log(
    "PASS 7: Payment amount and currency matched"
  );

  // =====================================
  // Verify Risk Assessment
  // =====================================

  assert.equal(
    validationResult.riskLevel,
    "0",
    "Gateway did not confirm an acceptable risk level"
  );

  console.log(
    "PASS 8: Payment risk assessment verified"
  );

  // =====================================
  // Display Safe Validation Result
  // =====================================

  console.log(
    "\nVerified sandbox payment:"
  );

  console.dir(
    {
      gatewayStatus:
        validationResult.gatewayStatus,

      transactionId:
        validationResult.transactionId,

      validationIdMatched:
        validationResult.validationId ===
        validationId,

      amountInMinorUnits:
        validationResult.amountInMinorUnits,

      currency:
        validationResult.currency,

      paymentMethod:
        validationResult.paymentMethod,

      bankTransactionIdReceived:
        Boolean(
          validationResult.bankTransactionId
        ),

      riskLevel:
        validationResult.riskLevel,
    },
    { depth: null }
  );

  console.log(
    "\nAll 8 real sandbox payment validation checks passed."
  );

  console.log(
    "No database records were created or modified."
  );
};

// =====================================
// Execute Test
// =====================================

main().catch((error: unknown) => {
  if (error instanceof AppError) {
    console.error(
      "Sandbox validation failed:",
      {
        statusCode:
          error.statusCode,

        message:
          error.message,
      }
    );
  } else {
    console.error(
      "Sandbox validation failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );
  }

  process.exitCode = 1;
});
