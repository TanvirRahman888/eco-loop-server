import type { Types } from "mongoose";

import type { PaymentStatus } from "../constants/statuses.js";

export type PaymentGateway = "stripe";

export type PaymentAttemptStatus = Exclude<PaymentStatus, "UNPAID">;

export interface IPayment {
  requestId: Types.ObjectId;

  requestNumber: string;

  customerId: string;

  amount: number;

  amountInMinorUnits: number;

  currency: string;

  gateway: PaymentGateway;

  paymentMethod: string;

  transactionId: string | null;

  stripeSessionId: string | null;

  stripePaymentIntentId: string | null;

  status: PaymentAttemptStatus;

  isVerified: boolean;

  verifiedAt: Date | null;

  paidAt: Date | null;

  failureReason: string;

  createdAt: Date;

  updatedAt: Date;
}
