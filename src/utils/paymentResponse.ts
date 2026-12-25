
import type { Types } from "mongoose";

import type {
  IPayment,
  ICustomerPaymentResponse,
  IAdminPaymentResponse,
} from "../interfaces/payment.interface.js";

// =====================================
// Customer Payment Response Source
// =====================================

type CustomerPaymentSource = Pick<
  IPayment,
  | "requestId"
  | "requestNumber"
  | "amount"
  | "currency"
  | "gateway"
  | "paymentMethod"
  | "transactionId"
  | "status"
  | "isVerified"
  | "verifiedAt"
  | "paidAt"
  | "failedAt"
  | "cancelledAt"
  | "createdAt"
  | "updatedAt"
> & {
  _id: Types.ObjectId;
};

// =====================================
// Admin Payment Response Source
// =====================================

type AdminPaymentSource =
  CustomerPaymentSource &
  Pick<
    IPayment,
    | "customerId"
    | "amountInMinorUnits"
    | "sslBankTransactionId"
    | "gatewayStatus"
    | "riskLevel"
    | "riskTitle"
    | "failureReason"
  >;

// =====================================
// Customer Payment Projection
// =====================================

const customerProjection = {
  _id: 1,

  requestId: 1,

  requestNumber: 1,

  amount: 1,

  currency: 1,

  gateway: 1,

  paymentMethod: 1,

  transactionId: 1,

  status: 1,

  isVerified: 1,

  verifiedAt: 1,

  paidAt: 1,

  failedAt: 1,

  cancelledAt: 1,

  createdAt: 1,

  updatedAt: 1,
} as const;

// =====================================
// Admin Payment Projection
// =====================================

const adminProjection = {
  ...customerProjection,

  customerId: 1,

  amountInMinorUnits: 1,

  sslBankTransactionId: 1,

  gatewayStatus: 1,

  riskLevel: 1,

  riskTitle: 1,

  failureReason: 1,
} as const;

// =====================================
// Map Customer Payment Response
// =====================================

const toCustomerResponse = (
  payment: CustomerPaymentSource
): ICustomerPaymentResponse => {
  return {
    paymentId:
      payment._id.toString(),

    requestId:
      payment.requestId.toString(),

    requestNumber:
      payment.requestNumber,

    amount:
      payment.amount,

    currency:
      payment.currency,

    gateway:
      payment.gateway,

    paymentMethod:
      payment.paymentMethod,

    transactionId:
      payment.transactionId,

    status:
      payment.status,

    isVerified:
      payment.isVerified,

    verifiedAt:
      payment.verifiedAt,

    paidAt:
      payment.paidAt,

    failedAt:
      payment.failedAt,

    cancelledAt:
      payment.cancelledAt,

    createdAt:
      payment.createdAt,

    updatedAt:
      payment.updatedAt,
  };
};

// =====================================
// Map Admin Payment Response
// =====================================

const toAdminResponse = (
  payment: AdminPaymentSource
): IAdminPaymentResponse => {
  return {
    ...toCustomerResponse(payment),

    customerId:
      payment.customerId,

    amountInMinorUnits:
      payment.amountInMinorUnits,

    sslBankTransactionId:
      payment.sslBankTransactionId,

    gatewayStatus:
      payment.gatewayStatus,

    riskLevel:
      payment.riskLevel,

    riskTitle:
      payment.riskTitle,

    failureReason:
      payment.failureReason,
  };
};

// =====================================
// Export Payment Response Utility
// =====================================

export const PaymentResponse = {
  customerProjection,

  adminProjection,

  toCustomerResponse,

  toAdminResponse,
};
