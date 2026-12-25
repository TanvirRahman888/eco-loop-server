
import type { Types } from "mongoose";

import type {
  PaymentGateway,
  PaymentCurrency,
  PaymentAttemptStatus,
} from "../constants/payment.js";

import type {
  IPaginationMeta,
} from "./response.interface.js";

// =====================================
// Payment Type Exports
// =====================================

export type {
  PaymentGateway,
  PaymentCurrency,
  PaymentAttemptStatus,
} from "../constants/payment.js";

// =====================================
// Payment Interface
// =====================================

export interface IPayment {
  // Collection Request Reference

  requestId: Types.ObjectId;

  requestNumber: string;

  customerId: string;

  // Payment Amount

  amount: number;

  amountInMinorUnits: number;

  currency: PaymentCurrency;

  // Payment Gateway

  gateway: PaymentGateway;

  paymentMethod: string;

  // Merchant Transaction Reference

  transactionId: string;

  // SSLCOMMERZ References

  sslSessionKey: string | null;

  sslValidationId: string | null;

  sslBankTransactionId: string | null;

  gatewayPageUrl: string | null;

  // Gateway Response Information

  gatewayStatus: string | null;

  riskLevel: string | null;

  riskTitle: string | null;

  // Payment Status

  status: PaymentAttemptStatus;

  // Payment Verification

  isVerified: boolean;

  verifiedAt: Date | null;

  // Payment Outcome

  paidAt: Date | null;

  failedAt: Date | null;

  cancelledAt: Date | null;

  failureReason: string;

  // Timestamps

  createdAt: Date;

  updatedAt: Date;
}

// =====================================
// Payment Initiation Result
// =====================================

export interface IPaymentInitiationResult {
  paymentId: string;

  requestId: string;

  requestNumber: string;

  transactionId: string;

  amount: number;

  currency: PaymentCurrency;

  gateway: PaymentGateway;

  status: PaymentAttemptStatus;

  gatewayPageUrl: string;
}

// =====================================
// Customer Payment Response
// =====================================

export interface ICustomerPaymentResponse {
  paymentId: string;

  requestId: string;

  requestNumber: string;

  amount: number;

  currency: PaymentCurrency;

  gateway: PaymentGateway;

  paymentMethod: string;

  transactionId: string;

  status: PaymentAttemptStatus;

  isVerified: boolean;

  verifiedAt: Date | null;

  paidAt: Date | null;

  failedAt: Date | null;

  cancelledAt: Date | null;

  createdAt: Date;

  updatedAt: Date;
}

// =====================================
// Admin Payment Response
// =====================================

export interface IAdminPaymentResponse
  extends ICustomerPaymentResponse {
  customerId: string;

  amountInMinorUnits: number;

  sslBankTransactionId: string | null;

  gatewayStatus: string | null;

  riskLevel: string | null;

  riskTitle: string | null;

  failureReason: string;
}

// =====================================
// Customer Payment List Result
// =====================================

export interface ICustomerPaymentListResult {
  data: ICustomerPaymentResponse[];

  meta: IPaginationMeta;
}

// =====================================
// Admin Payment List Result
// =====================================

export interface IAdminPaymentListResult {
  data: IAdminPaymentResponse[];

  meta: IPaginationMeta;
}
