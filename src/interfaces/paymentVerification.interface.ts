
import type {
  PaymentAttemptStatus,
  PaymentCurrency,
  PaymentFailureReason,
} from "../constants/payment.js";

// =====================================
// Payment Callback Sources
// =====================================

export type PaymentCallbackSource =
  | "SUCCESS"
  | "FAIL"
  | "CANCEL"
  | "IPN";

// =====================================
// Payment Verification Failure Result
// =====================================

export interface IPaymentVerificationFailure {
  success: false;

  reason: PaymentFailureReason;

  message: string;
}

// =====================================
// Verified Gateway Transaction
// =====================================

export interface IVerifiedPaymentTransaction {
  transactionId: string;

  validationId: string;

  amountInMinorUnits: number;

  currency: PaymentCurrency;

  gatewayStatus: string;

  bankTransactionId: string | null;

  paymentMethod: string;

  riskLevel: string;

  riskTitle: string | null;
}

// =====================================
// Payment Verification Success Result
// =====================================

export interface IPaymentVerificationSuccess {
  success: true;

  transaction: IVerifiedPaymentTransaction;
}

// =====================================
// Payment Verification Result
// =====================================

export type PaymentVerificationResult =
  | IPaymentVerificationSuccess
  | IPaymentVerificationFailure;

// =====================================
// Payment Callback Result
// =====================================

export interface IPaymentCallbackResult {
  paymentId: string;

  requestId: string;

  transactionId: string;

  status: PaymentAttemptStatus;

  isVerified: boolean;

  alreadyProcessed: boolean;
}
