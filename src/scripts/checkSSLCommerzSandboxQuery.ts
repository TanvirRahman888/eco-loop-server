
import assert from "node:assert/strict";

import sslcommerzConfig from "../config/sslcommerz.js";

import {
  SSLCommerzService,
} from "../services/sslcommerz.service.js";

import AppError from "../utils/AppError.js";

// =====================================
// Execute Real Sandbox Transaction Query
// =====================================

const main = async (): Promise<void> => {
  console.log(
    "Starting real SSLCOMMERZ transaction inquiry..."
  );

  // =====================================
  // Sandbox Safety Check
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
  // Read Transaction ID
  // =====================================

  const transactionId =
    process.argv[2]?.trim();

  if (!transactionId) {
    throw new AppError(
      400,
      "Please provide a sandbox transaction ID"
    );
  }

  console.log(
    "\nQuerying transaction:",
    transactionId
  );

  // =====================================
  // Query Real Gateway
  // =====================================

  const result =
    await SSLCommerzService.queryTransaction({
      transactionId,
    });

  console.log(
    "PASS 2: Gateway transaction query completed"
  );

  // =====================================
  // Verify Transaction References
  // =====================================

  assert.equal(
    result.transactionCount,
    result.transactions.length
  );

  assert.ok(
    result.transactions.every(
      (transaction) =>
        transaction.transactionId ===
        transactionId
    )
  );

  console.log(
    "PASS 3: Transaction response consistency verified"
  );

  // =====================================
  // Display Safe Transaction Information
  // =====================================

  console.dir(
    {
      apiConnect:
        result.apiConnect,

      transactionCount:
        result.transactionCount,

      transactions:
        result.transactions.map(
          (transaction) => ({
            gatewayStatus:
              transaction.gatewayStatus,

            transactionId:
              transaction.transactionId,

            validationIdReceived:
              Boolean(transaction.validationId),

            amountInMinorUnits:
              transaction.amountInMinorUnits,

            currency:
              transaction.currency,

            riskLevel:
              transaction.riskLevel,
          })
        ),
    },
    { depth: null }
  );

  // =====================================
  // Report Transaction Availability
  // =====================================

  if (result.transactionCount === 0) {
    console.log(
      "\nNo transactions found."
    );

    console.log(
      "Payment outcome remains unresolved."
    );
  }

  console.log(
    "\nAll 3 sandbox inquiry checks passed."
  );

  console.log(
    "No database records were modified."
  );
};

// =====================================
// Execute Test
// =====================================

main().catch((error: unknown) => {
  if (error instanceof AppError) {
    console.error(
      "Sandbox inquiry failed:",
      {
        statusCode:
          error.statusCode,

        message:
          error.message,
      }
    );
  } else {
    console.error(
      "Sandbox inquiry failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );
  }

  process.exitCode = 1;
});
