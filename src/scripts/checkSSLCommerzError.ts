
import assert from "node:assert/strict";

import AppError from "../utils/AppError.js";

import SSLCommerzError, {
  SSL_COMMERZ_ERROR_CLASSIFICATION,
} from "../utils/SSLCommerzError.js";

// =====================================
// Run Gateway Error Classification Tests
// =====================================

const main = (): void => {
  console.log(
    "Starting SSLCOMMERZ error classification tests..."
  );

  // =====================================
  // Test 1: AppError Compatibility
  // =====================================

  const notDispatchedError =
    new SSLCommerzError(
      500,
      "Invalid payment gateway configuration",
      SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
    );

  assert.ok(
    notDispatchedError instanceof Error
  );

  assert.ok(
    notDispatchedError instanceof AppError
  );

  assert.ok(
    notDispatchedError instanceof SSLCommerzError
  );

  console.log(
    "PASS 1: AppError inheritance verified"
  );

  // =====================================
  // Test 2: Error Properties
  // =====================================

  assert.equal(
    notDispatchedError.name,
    "SSLCommerzError"
  );

  assert.equal(
    notDispatchedError.statusCode,
    500
  );

  assert.equal(
    notDispatchedError.message,
    "Invalid payment gateway configuration"
  );

  console.log(
    "PASS 2: Error properties preserved"
  );

  // =====================================
  // Test 3: Not Dispatched Classification
  // =====================================

  assert.equal(
    notDispatchedError.classification,
    SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
  );

  assert.equal(
    notDispatchedError.canReleaseReservation,
    true
  );

  console.log(
    "PASS 3: Not dispatched permits reservation release"
  );

  // =====================================
  // Test 4: Definitive Rejection
  // =====================================

  const rejectionError =
    new SSLCommerzError(
      502,
      "Payment gateway rejected session creation",
      SSL_COMMERZ_ERROR_CLASSIFICATION.DEFINITIVE_REJECTION
    );

  assert.equal(
    rejectionError.classification,
    SSL_COMMERZ_ERROR_CLASSIFICATION.DEFINITIVE_REJECTION
  );

  assert.equal(
    rejectionError.canReleaseReservation,
    true
  );

  console.log(
    "PASS 4: Definitive rejection permits reservation release"
  );

  // =====================================
  // Test 5: Uncertain Gateway Timeout
  // =====================================

  const timeoutError =
    new SSLCommerzError(
      504,
      "Payment gateway request timed out",
      SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
    );

  assert.equal(
    timeoutError.statusCode,
    504
  );

  assert.equal(
    timeoutError.canReleaseReservation,
    false
  );

  console.log(
    "PASS 5: Gateway timeout prevents reservation release"
  );

  // =====================================
  // Test 6: Uncertain Gateway Response
  // =====================================

  const invalidResponseError =
    new SSLCommerzError(
      502,
      "Payment gateway returned an invalid response",
      SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
    );

  assert.equal(
    invalidResponseError.canReleaseReservation,
    false
  );

  console.log(
    "PASS 6: Invalid gateway response prevents reservation release"
  );

  // =====================================
  // Test 7: Generic AppError Is Not
  // A Classified Gateway Error
  // =====================================

  const genericError =
    new AppError(
      502,
      "Generic application error"
    );

  assert.equal(
    genericError instanceof SSLCommerzError,
    false
  );

  console.log(
    "PASS 7: Generic AppError remains unclassified"
  );

  // =====================================
  // Test 8: HTTP Status Alone Does Not
  // Determine Reservation Release
  // =====================================

  assert.equal(
    rejectionError.statusCode,
    invalidResponseError.statusCode
  );

  assert.notEqual(
    rejectionError.canReleaseReservation,
    invalidResponseError.canReleaseReservation
  );

  console.log(
    "PASS 8: HTTP status alone cannot determine safe release"
  );

  // =====================================
  // Test Summary
  // =====================================

  console.log(
    "\nAll 8 SSLCOMMERZ error classification tests passed."
  );

  console.log(
    "No database or gateway operations were performed."
  );
};

// =====================================
// Execute Tests
// =====================================

try {
  main();
} catch (error: unknown) {
  console.error(
    "SSLCOMMERZ error classification tests failed:",
    error instanceof Error
      ? error.message
      : "Unknown error"
  );

  process.exitCode = 1;
}
