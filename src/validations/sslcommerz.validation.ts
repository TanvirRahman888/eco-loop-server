
import { z } from "zod";

import sslcommerzConfig from "../config/sslcommerz.js";

import {
  PAYMENT_CURRENCY,
} from "../constants/payment.js";

import {
  CollectionFee,
} from "../utils/collectionFee.js";

// =====================================
// Gateway Amount Limits
// =====================================

const minAmountInMinorUnits =
  CollectionFee.toMinorUnits(
    sslcommerzConfig.limits.minAmount
  );

const maxAmountInMinorUnits =
  CollectionFee.toMinorUnits(
    sslcommerzConfig.limits.maxAmount
  );

// =====================================
// Gateway Customer Information Schema
// =====================================

const customerSchema = z.object({
  name: z.string()
    .trim()
    .min(1)
    .max(50),

  email: z.string()
    .trim()
    .email()
    .max(50),

  phone: z.string()
    .trim()
    .min(1)
    .max(20),

  address: z.string()
    .trim()
    .min(1),

  city: z.string()
    .trim()
    .min(1)
    .max(50),

  postcode: z.string()
    .trim()
    .min(1)
    .max(30)
    .optional(),
});

// =====================================
// Merchant Transaction ID Schema
// =====================================

const merchantTransactionIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(
    sslcommerzConfig.limits
      .maxTransactionIdLength
  )
  .regex(/^[A-Za-z0-9_-]+$/);

// =====================================
// Payment Session Input Schema
// =====================================

const sessionInputSchema = z.object({
  transactionId:
    merchantTransactionIdSchema,

  requestNumber: z.string()
    .trim()
    .min(1)
    .max(255),

  amountInMinorUnits: z.number()
    .int()
    .min(minAmountInMinorUnits)
    .max(maxAmountInMinorUnits),

  currency: z.literal(
    PAYMENT_CURRENCY.BDT
  ),

  customer: customerSchema,
});

// =====================================
// Gateway Session Response Schema
// =====================================

const sessionResponseSchema = z.object({
  status: z.string()
    .trim()
    .min(1)
    .max(100),

  failedreason: z.string()
    .nullable()
    .optional(),

  sessionkey: z.string()
    .nullable()
    .optional(),

  GatewayPageURL: z.string()
    .nullable()
    .optional(),
});

// =====================================
// Payment Validation Input Schema
// =====================================

const validationIdSchema = z.string()
  .trim()
  .min(1)
  .max(500);

const validationInputSchema = z.object({
  validationId: validationIdSchema,
});

// =====================================
// Optional Gateway String
// =====================================

const optionalGatewayString = (
  maxLength: number
) => {
  return z.string()
    .trim()
    .max(maxLength)
    .nullish();
};

// =====================================
// Gateway Decimal Amount Schema
// =====================================

const gatewayAmountSchema = z.union([
  z.string()
    .trim()
    .max(32)
    .regex(/^\d+(?:\.\d{1,2})?$/),

  z.number()
    .finite()
    .nonnegative(),
]);

// =====================================
// Gateway Risk Level Schema
// =====================================

const gatewayRiskLevelSchema = z.union([
  z.string()
    .trim()
    .max(50),

  z.number()
    .int()
    .nonnegative(),
]).nullish();

// =====================================
// Gateway Transaction Data Schema
// =====================================

const transactionDataSchema = z.object({
  status: z.string()
    .trim()
    .min(1)
    .max(100),

  tran_id:
    optionalGatewayString(100),

  val_id:
    optionalGatewayString(500),

  amount:
    gatewayAmountSchema.nullish(),

  currency:
    optionalGatewayString(20),

  currency_type:
    optionalGatewayString(20),

  currency_amount:
    gatewayAmountSchema.nullish(),

  store_amount:
    gatewayAmountSchema.nullish(),

  bank_tran_id:
    optionalGatewayString(500),

  card_type:
    optionalGatewayString(100),

  tran_date:
    optionalGatewayString(100),

  risk_level:
    gatewayRiskLevelSchema,

  risk_title:
    optionalGatewayString(500),
});

// =====================================
// Gateway Validation Response Schema
// =====================================

const validationResponseSchema =
  transactionDataSchema.extend({
    APIConnect:
      optionalGatewayString(100),

    error:
      optionalGatewayString(1000),

    validated_on:
      optionalGatewayString(100),

    validated_by:
      optionalGatewayString(100),
  });

// =====================================
// Transaction Query Input Schema
// =====================================

const transactionQueryInputSchema = z.union([
  z.strictObject({
    transactionId:
      merchantTransactionIdSchema,
  }),

  z.strictObject({
    sessionKey: z.string()
      .trim()
      .min(1)
      .max(500),
  }),
]);

// =====================================
// Gateway Transaction Count Schema
// =====================================

const transactionCountSchema = z.union([
  z.number()
    .int()
    .nonnegative()
    .max(Number.MAX_SAFE_INTEGER),

  z.string()
    .trim()
    .max(16)
    .regex(/^\d+$/)
    .transform((value) => Number(value))
    .pipe(
      z.number()
        .int()
        .nonnegative()
        .max(Number.MAX_SAFE_INTEGER)
    ),
]);

// =====================================
// Gateway Transaction Query Response
// =====================================

const transactionQueryResponseSchema =
  z.object({
    APIConnect:
      optionalGatewayString(100),

    no_of_trans_found:
      transactionCountSchema.nullish(),

    element:
      z.array(
        transactionDataSchema
      ).nullish(),

    error:
      optionalGatewayString(1000),
  });

// =====================================
// Callback Optional String Schema
// =====================================

const optionalCallbackString = (
  maxLength: number
) => {
  return z.string()
    .trim()
    .max(maxLength)
    .optional();
};

// =====================================
// Callback Validation ID Schema
// =====================================

const optionalCallbackValidationIdSchema =
  z.string()
    .trim()
    .max(500)
    .optional()
    .transform(
      (value) => value || undefined
    );

// =====================================
// Base Gateway Callback Schema
// =====================================

const callbackPayloadSchema = z.object({
  tran_id:
    merchantTransactionIdSchema,

  val_id:
    optionalCallbackValidationIdSchema,

  status:
    optionalCallbackString(100),

  amount:
    optionalCallbackString(32),

  currency:
    optionalCallbackString(20),

  currency_type:
    optionalCallbackString(20),

  currency_amount:
    optionalCallbackString(32),

  store_amount:
    optionalCallbackString(32),

  bank_tran_id:
    optionalCallbackString(500),

  card_type:
    optionalCallbackString(100),

  tran_date:
    optionalCallbackString(100),

  risk_level:
    optionalCallbackString(50),

  risk_title:
    optionalCallbackString(500),

  verify_sign:
    optionalCallbackString(500),

  verify_key:
    optionalCallbackString(2000),

  verify_sign_sha2:
    optionalCallbackString(500),
});

// =====================================
// Successful Payment Callback Schema
// =====================================

const successCallbackSchema =
  callbackPayloadSchema.extend({
    val_id: validationIdSchema,
  });

// =====================================
// Failed Payment Callback Schema
// =====================================

const failCallbackSchema =
  callbackPayloadSchema;

// =====================================
// Cancelled Payment Callback Schema
// =====================================

const cancelCallbackSchema =
  callbackPayloadSchema;

// =====================================
// Instant Payment Notification Schema
// =====================================

const ipnCallbackSchema =
  callbackPayloadSchema;

// =====================================
// Callback Input Types
// =====================================

export type SSLCommerzCallbackInput =
  z.infer<
    typeof callbackPayloadSchema
  >;

export type SSLCommerzSuccessCallbackInput =
  z.infer<
    typeof successCallbackSchema
  >;

// =====================================
// Export Gateway Validation Schemas
// =====================================

export const SSLCommerzValidation = {
  sessionInputSchema,

  sessionResponseSchema,

  validationInputSchema,

  transactionDataSchema,

  validationResponseSchema,

  transactionQueryInputSchema,

  transactionQueryResponseSchema,

  callbackPayloadSchema,

  successCallbackSchema,

  failCallbackSchema,

  cancelCallbackSchema,

  ipnCallbackSchema,
};
