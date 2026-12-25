
import {
  PAYMENT_GATEWAY,
  PAYMENT_CURRENCY,
  PAYMENT_FAILURE_REASON,
  DEFAULT_PAYMENT_METHOD,
} from "../constants/payment.js";

import type {
  PaymentFailureReason,
} from "../constants/payment.js";

import type {
  IPayment,
} from "../interfaces/payment.interface.js";

import type {
  ISSLCommerzValidationResult,
} from "../interfaces/sslcommerz.interface.js";

import type {
  IPaymentVerificationFailure,
  PaymentVerificationResult,
} from "../interfaces/paymentVerification.interface.js";

import {
  CollectionFee,
} from "./collectionFee.js";

import {
  isSuccessfulGatewayStatus,
} from "./normalizeSSLCommerzTransaction.js";

// =====================================
// Payment Verification Failure
// =====================================

const verificationFailure = (
  reason: PaymentFailureReason,
  message: string
): IPaymentVerificationFailure => {
  return {
    success: false,
    reason,
    message,
  };
};

// =====================================
// Validate Stored Payment Amount
// =====================================

const hasValidStoredAmount = (
  payment: IPayment
): boolean => {
  if (
    !Number.isSafeInteger(
      payment.amountInMinorUnits
    ) ||
    payment.amountInMinorUnits <= 0
  ) {
    return false;
  }

  try {
    return (
      CollectionFee.toMinorUnits(
        payment.amount
      ) === payment.amountInMinorUnits
    );
  } catch {
    return false;
  }
};

// =====================================
// Verify Gateway Transaction
// =====================================

export const verifyPaymentTransaction = (
  payment: IPayment,

  gatewayTransaction:
    ISSLCommerzValidationResult,

  expectedValidationId: string
): PaymentVerificationResult => {
  // =====================================
  // Verify Supported Payment Gateway
  // =====================================

  if (
    payment.gateway !==
    PAYMENT_GATEWAY.SSLCOMMERZ
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .VERIFICATION_FAILED,

      "Unsupported payment gateway"
    );
  }

  // =====================================
  // Verify Successful Gateway Status
  // =====================================

  if (
    !isSuccessfulGatewayStatus(
      gatewayTransaction.gatewayStatus
    )
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .VERIFICATION_FAILED,

      "Payment gateway has not confirmed a successful transaction"
    );
  }

  // =====================================
  // Verify Merchant Transaction ID
  // =====================================

  if (
    !gatewayTransaction.transactionId ||
    gatewayTransaction.transactionId !==
      payment.transactionId
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .TRANSACTION_MISMATCH,

      "Payment transaction ID does not match"
    );
  }

  // =====================================
  // Verify Gateway Validation ID
  // =====================================

  if (
    !expectedValidationId ||
    !gatewayTransaction.validationId ||
    gatewayTransaction.validationId !==
      expectedValidationId
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .VERIFICATION_FAILED,

      "Payment validation ID does not match"
    );
  }

  // =====================================
  // Verify Existing Validation Reference
  // =====================================

  if (
    payment.sslValidationId !== null &&
    payment.sslValidationId !==
      gatewayTransaction.validationId
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .VERIFICATION_FAILED,

      "Payment already has a different validation reference"
    );
  }

  // =====================================
  // Verify Stored Payment Amount
  // =====================================

  if (
    !hasValidStoredAmount(payment)
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .AMOUNT_MISMATCH,

      "Stored payment amount is inconsistent"
    );
  }

  // =====================================
  // Verify Gateway Transaction Amount
  // =====================================

  if (
    gatewayTransaction.amountInMinorUnits ===
      null ||

    !Number.isSafeInteger(
      gatewayTransaction.amountInMinorUnits
    ) ||

    gatewayTransaction.amountInMinorUnits !==
      payment.amountInMinorUnits
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .AMOUNT_MISMATCH,

      "Gateway transaction amount does not match the expected payment amount"
    );
  }

  // =====================================
  // Verify Transaction Currency
  // =====================================

  if (
    payment.currency !==
      PAYMENT_CURRENCY.BDT ||

    gatewayTransaction.currency !==
      PAYMENT_CURRENCY.BDT ||

    gatewayTransaction.currency !==
      payment.currency
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .CURRENCY_MISMATCH,

      "Gateway transaction currency does not match"
    );
  }

  // =====================================
  // Verify Gateway Risk Level
  // =====================================

  if (
    gatewayTransaction.riskLevel !== "0"
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .RISK_DETECTED,

      "Payment requires additional risk verification"
    );
  }

  // =====================================
  // Verify Existing Bank Reference
  // =====================================

  if (
    payment.sslBankTransactionId !== null &&
    payment.sslBankTransactionId !==
      gatewayTransaction.bankTransactionId
  ) {
    return verificationFailure(
      PAYMENT_FAILURE_REASON
        .TRANSACTION_MISMATCH,

      "Gateway bank transaction reference does not match"
    );
  }

  // =====================================
  // Return Verified Transaction
  // =====================================

  return {
    success: true,

    transaction: {
      transactionId:
        gatewayTransaction.transactionId,

      validationId:
        gatewayTransaction.validationId,

      amountInMinorUnits:
        gatewayTransaction.amountInMinorUnits,

      currency:
        PAYMENT_CURRENCY.BDT,

      gatewayStatus:
        gatewayTransaction.gatewayStatus,

      bankTransactionId:
        gatewayTransaction.bankTransactionId,

      paymentMethod:
        gatewayTransaction.paymentMethod ||
        DEFAULT_PAYMENT_METHOD,

      riskLevel:
        gatewayTransaction.riskLevel,

      riskTitle:
        gatewayTransaction.riskTitle,
    },
  };
};
