
import { z } from "zod";

// =====================================
// MongoDB ObjectId Validation
// =====================================

const objectIdSchema = z
  .string()
  .trim()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid collection request ID"
  );

// =====================================
// Initiate Payment Validation
// =====================================

const initiatePaymentSchema = z.strictObject({
  requestId: objectIdSchema,
});

// =====================================
// Payment Validation Types
// =====================================

export type InitiatePaymentInput = z.infer<
  typeof initiatePaymentSchema
>;

// =====================================
// Export Payment Validations
// =====================================

export const PaymentValidation = {
  initiatePaymentSchema,
};
