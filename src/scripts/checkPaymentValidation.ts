
import assert from "node:assert/strict";

import {
  PaymentValidation,
} from "../validations/payment.validation.js";

// =====================================
// Payment Validation Tests
// =====================================

const main = (): void => {
  console.log(
    "Starting payment initiation validation tests..."
  );

  const schema =
    PaymentValidation.initiatePaymentSchema;

  const validRequestId =
    "675f12345678901234567890";

  // =====================================
  // Test 1: Valid Request ID
  // =====================================

  const validResult = schema.safeParse({
    requestId: validRequestId,
  });

  assert.equal(validResult.success, true);

  if (validResult.success) {
    assert.equal(
      validResult.data.requestId,
      validRequestId
    );
  }

  console.log(
    "PASS 1: Valid request ID accepted"
  );

  // =====================================
  // Test 2: Missing Request ID
  // =====================================

  assert.equal(
    schema.safeParse({}).success,
    false
  );

  console.log(
    "PASS 2: Missing request ID rejected"
  );

  // =====================================
  // Test 3: Empty Request ID
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: "",
    }).success,
    false
  );

  console.log(
    "PASS 3: Empty request ID rejected"
  );

  // =====================================
  // Test 4: Invalid ObjectId Length
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: "123456",
    }).success,
    false
  );

  console.log(
    "PASS 4: Invalid ObjectId length rejected"
  );

  // =====================================
  // Test 5: Non-Hexadecimal ObjectId
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: "zzzzzzzzzzzzzzzzzzzzzzzz",
    }).success,
    false
  );

  console.log(
    "PASS 5: Non-hexadecimal ObjectId rejected"
  );

  // =====================================
  // Test 6: Non-String Request ID
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: 123456,
    }).success,
    false
  );

  console.log(
    "PASS 6: Non-string request ID rejected"
  );

  // =====================================
  // Test 7: Null Request ID
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: null,
    }).success,
    false
  );

  console.log(
    "PASS 7: Null request ID rejected"
  );

  // =====================================
  // Test 8: Unauthorized Amount
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: validRequestId,
      amount: 1,
    }).success,
    false
  );

  console.log(
    "PASS 8: Customer-supplied amount rejected"
  );

  // =====================================
  // Test 9: Unauthorized Currency
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: validRequestId,
      currency: "USD",
    }).success,
    false
  );

  console.log(
    "PASS 9: Customer-supplied currency rejected"
  );

  // =====================================
  // Test 10: Unauthorized Customer ID
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: validRequestId,
      customerId: "another-customer",
    }).success,
    false
  );

  console.log(
    "PASS 10: Customer-supplied ownership rejected"
  );

  // =====================================
  // Test 11: Unauthorized Transaction ID
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: validRequestId,
      transactionId: "CUSTOM-TRANSACTION",
    }).success,
    false
  );

  console.log(
    "PASS 11: Customer-supplied transaction ID rejected"
  );

  // =====================================
  // Test 12: Unauthorized Payment Status
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: validRequestId,
      paymentStatus: "PAID",
    }).success,
    false
  );

  console.log(
    "PASS 12: Customer-supplied payment status rejected"
  );

  // =====================================
  // Test 13: Request ID Whitespace
  // =====================================

  const trimmedResult = schema.safeParse({
    requestId: `  ${validRequestId}  `,
  });

  assert.equal(
    trimmedResult.success,
    true
  );

  if (trimmedResult.success) {
    assert.equal(
      trimmedResult.data.requestId,
      validRequestId
    );
  }

  console.log(
    "PASS 13: Request ID whitespace normalized"
  );

  // =====================================
  // Test 14: Uppercase ObjectId
  // =====================================

  assert.equal(
    schema.safeParse({
      requestId: validRequestId.toUpperCase(),
    }).success,
    true
  );

  console.log(
    "PASS 14: Uppercase ObjectId accepted"
  );

  // =====================================
  // Test 15: Invalid Request Body
  // =====================================

  const invalidBodies = [
    null,
    undefined,
    [],
    "invalid-body",
    123,
  ];

  for (const body of invalidBodies) {
    assert.equal(
      schema.safeParse(body).success,
      false
    );
  }

  console.log(
    "PASS 15: Invalid request body structures rejected"
  );

  // =====================================
  // Test Summary
  // =====================================

  console.log(
    "\nAll 15 payment initiation validation tests passed."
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
    "Payment validation tests failed:",
    error instanceof Error
      ? error.message
      : "Unknown error"
  );

  process.exitCode = 1;
}
