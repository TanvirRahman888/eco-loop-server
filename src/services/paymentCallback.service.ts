
import mongoose from "mongoose";

import type {
  ClientSession,
  HydratedDocument,
} from "mongoose";

import Payment from "../models/Payment.js";

import CollectionRequest from "../models/CollectionRequest.js";

import Notification from "../models/Notification.js";

import {
  REQUEST_STATUS,
  PAYMENT_STATUS,
  NOTIFICATION_TYPE,
} from "../constants/statuses.js";

import {
  PAYMENT_GATEWAY,
  PAYMENT_CURRENCY,
  PAYMENT_ATTEMPT_STATUS,
  PAYMENT_FAILURE_REASON,
} from "../constants/payment.js";

import type {
  IPayment,
} from "../interfaces/payment.interface.js";

import type {
  ICollectionRequest,
} from "../interfaces/collectionRequest.interface.js";

import type {
  ISSLCommerzValidationResult,
} from "../interfaces/sslcommerz.interface.js";

import type {
  PaymentCallbackSource,
  IPaymentCallbackResult,
} from "../interfaces/paymentVerification.interface.js";

import type {
  SSLCommerzCallbackInput,
} from "../validations/sslcommerz.validation.js";

import {
  SSLCommerzService,
} from "./sslcommerz.service.js";

import {
  CollectionFee,
} from "../utils/collectionFee.js";

import {
  isSuccessfulGatewayStatus,
} from "../utils/normalizeSSLCommerzTransaction.js";

import {
  verifyPaymentTransaction,
} from "../utils/verifyPaymentTransaction.js";

import AppError from "../utils/AppError.js";

// =====================================
// Payment Document Type
// =====================================

type PaymentDocument =
  HydratedDocument<IPayment>;

// =====================================
// Collection Request Document Type
// =====================================

type CollectionRequestDocument =
  HydratedDocument<ICollectionRequest>;

// =====================================
// Confirmed Terminal Failure Type
// =====================================

type TerminalPaymentFailure =
  | "FAILED"
  | "CANCELLED";

// =====================================
// Gateway Terminal Failure Policy
// =====================================

// Keep disabled until the gateway's
// transaction-level terminal statuses
// are independently confirmed.
//
// A failed checkout attempt does not
// necessarily mean the payment session
// can no longer accept payment.

const CONFIRMED_TERMINAL_FAILURE_STATUSES:
  ReadonlyMap<string, TerminalPaymentFailure> =
    new Map<string, TerminalPaymentFailure>();

// =====================================
// Build Public Callback Result
// =====================================

const buildCallbackResult = (
  payment: PaymentDocument,

  alreadyProcessed: boolean
): IPaymentCallbackResult => {
  return {
    paymentId:
      payment._id.toString(),

    requestId:
      payment.requestId.toString(),

    transactionId:
      payment.transactionId,

    status:
      payment.status,

    isVerified:
      payment.isVerified,

    alreadyProcessed,
  };
};

// =====================================
// Find Payment by Merchant Transaction ID
// =====================================

const findPaymentByTransactionId = async (
  transactionId: string,

  session?: ClientSession
): Promise<PaymentDocument> => {
  const query = Payment.findOne({
    transactionId,

    gateway:
      PAYMENT_GATEWAY.SSLCOMMERZ,
  });

  if (session) {
    query.session(session);
  }

  const payment =
    await query.exec();

  if (!payment) {
    throw new AppError(
      404,
      "Payment transaction not found"
    );
  }

  return payment;
};

// =====================================
// Find Associated Collection Request
// =====================================

const findAssociatedRequest = async (
  payment: PaymentDocument,

  session: ClientSession
): Promise<CollectionRequestDocument> => {
  const request =
    await CollectionRequest.findOne({
      _id:
        payment.requestId,

      customerId:
        payment.customerId,

      requestNumber:
        payment.requestNumber,
    }).session(session);

  if (!request) {
    throw new AppError(
      409,
      "Payment collection request is inconsistent"
    );
  }

  return request;
};

// =====================================
// Verify Collection Request Fee
// =====================================

const verifyRequestFee = (
  payment: PaymentDocument,

  request: CollectionRequestDocument
): void => {
  if (
    request.pricing.currency !==
      PAYMENT_CURRENCY.BDT ||

    request.pricing.currency !==
      payment.currency ||

    request.pricing.finalFee === null
  ) {
    throw new AppError(
      409,
      "Collection request payment information is inconsistent"
    );
  }

  let requestAmountInMinorUnits: number;

  try {
    requestAmountInMinorUnits =
      CollectionFee.toMinorUnits(
        request.pricing.finalFee
      );
  } catch {
    throw new AppError(
      409,
      "Collection request has an invalid final fee"
    );
  }

  if (
    requestAmountInMinorUnits !==
      payment.amountInMinorUnits
  ) {
    throw new AppError(
      409,
      "Collection request final fee does not match payment amount"
    );
  }
};

// =====================================
// Verify Pending Payment Reservation
// =====================================

const verifyPendingReservation = (
  payment: PaymentDocument,

  request: CollectionRequestDocument
): void => {
  if (
    payment.status !==
      PAYMENT_ATTEMPT_STATUS.PENDING ||

    payment.isVerified ||

    payment.verifiedAt !== null ||

    payment.paidAt !== null ||

    payment.failedAt !== null ||

    payment.cancelledAt !== null
  ) {
    throw new AppError(
      409,
      "Payment attempt is not in a valid pending state"
    );
  }

  if (
    request.status !==
      REQUEST_STATUS.AWAITING_PAYMENT ||

    request.paymentStatus !==
      PAYMENT_STATUS.PENDING
  ) {
    throw new AppError(
      409,
      "Collection request is not awaiting the pending payment"
    );
  }

  if (
    !request.collectionDetails.collectedAt ||

    request.pricing.totalActualWeight === null
  ) {
    throw new AppError(
      409,
      "Waste collection has not been confirmed"
    );
  }

  verifyRequestFee(
    payment,
    request
  );
};

// =====================================
// Verify Already Processed Payment
// =====================================

const verifyAlreadyPaidPayment = (
  payment: PaymentDocument,

  request: CollectionRequestDocument
): void => {
  if (
    payment.status !==
      PAYMENT_ATTEMPT_STATUS.PAID ||

    !payment.isVerified ||

    !payment.sslValidationId ||

    !payment.verifiedAt ||

    !payment.paidAt ||

    payment.failedAt !== null ||

    payment.cancelledAt !== null ||

    payment.failureReason
  ) {
    throw new AppError(
      409,
      "Existing successful payment is inconsistent"
    );
  }

  if (
    request.paymentStatus !==
      PAYMENT_STATUS.PAID ||

    (
      request.status !==
        REQUEST_STATUS.PAID &&

      request.status !==
        REQUEST_STATUS.COMPLETED
    )
  ) {
    throw new AppError(
      409,
      "Existing paid collection request is inconsistent"
    );
  }

  verifyRequestFee(
    payment,
    request
  );
};

// =====================================
// Return Existing Successful Payment
// =====================================

const getAlreadyPaidResult = async (
  transactionId: string
): Promise<IPaymentCallbackResult> => {
  const session =
    await mongoose.startSession();

  try {
    return await session.withTransaction(
      async () => {
        const payment =
          await findPaymentByTransactionId(
            transactionId,
            session
          );

        const request =
          await findAssociatedRequest(
            payment,
            session
          );

        verifyAlreadyPaidPayment(
          payment,
          request
        );

        return buildCallbackResult(
          payment,
          true
        );
      },

      {
        readConcern: {
          level: "snapshot",
        },

        writeConcern: {
          w: "majority",
        },

        readPreference: "primary",
      }
    );
  } finally {
    await session.endSession();
  }
};

// =====================================
// Create Payment Completed Notification
// =====================================

const createPaymentCompletedNotification =
  async (
    payment: PaymentDocument,

    session: ClientSession
  ): Promise<void> => {
    const notification =
      new Notification({
        userId:
          payment.customerId,

        type:
          NOTIFICATION_TYPE.PAYMENT_COMPLETED,

        title:
          "Payment completed",

        message:
          `Your payment of BDT ${payment.amount.toFixed(2)} for collection request ${payment.requestNumber} has been verified successfully.`,

        requestId:
          payment.requestId,

        link:
          `/dashboard/customer/requests/${payment.requestId.toString()}`,

        isRead: false,

        readAt: null,
      });

    await notification.save({
      session,
    });
  };

// =====================================
// Create Payment Failed Notification
// =====================================

const createPaymentFailedNotification =
  async (
    payment: PaymentDocument,

    outcome: TerminalPaymentFailure,

    session: ClientSession
  ): Promise<void> => {
    const isCancelled =
      outcome === "CANCELLED";

    const notification =
      new Notification({
        userId:
          payment.customerId,

        type:
          NOTIFICATION_TYPE.PAYMENT_FAILED,

        title:
          isCancelled
            ? "Payment cancelled"
            : "Payment failed",

        message:
          isCancelled
            ? `Your payment for collection request ${payment.requestNumber} was cancelled. You may initiate another payment.`
            : `Your payment for collection request ${payment.requestNumber} was unsuccessful. You may try again.`,

        requestId:
          payment.requestId,

        link:
          `/dashboard/customer/requests/${payment.requestId.toString()}`,

        isRead: false,

        readAt: null,
      });

    await notification.save({
      session,
    });
  };

// =====================================
// Atomically Process Successful Payment
// =====================================

const processVerifiedPayment = async (
  transactionId: string,

  gatewayTransaction:
    ISSLCommerzValidationResult,

  expectedValidationId: string
): Promise<IPaymentCallbackResult> => {
  const session =
    await mongoose.startSession();

  try {
    return await session.withTransaction(
      async () => {
        // Reload payment inside transaction.

        const payment =
          await findPaymentByTransactionId(
            transactionId,
            session
          );

        // Independently retrieved gateway
        // information must match the current
        // stored payment.

        const verification =
          verifyPaymentTransaction(
            payment,
            gatewayTransaction,
            expectedValidationId
          );

        if (!verification.success) {
          throw new AppError(
            409,
            verification.message
          );
        }

        const verifiedTransaction =
          verification.transaction;

        const request =
          await findAssociatedRequest(
            payment,
            session
          );

        // =====================================
        // Handle Concurrent or Duplicate Success
        // =====================================

        if (
          payment.status ===
          PAYMENT_ATTEMPT_STATUS.PAID
        ) {
          verifyAlreadyPaidPayment(
            payment,
            request
          );

          return buildCallbackResult(
            payment,
            true
          );
        }

        // =====================================
        // Verify Current Reservation
        // =====================================

        verifyPendingReservation(
          payment,
          request
        );

        // =====================================
        // Update Payment Document
        // =====================================

        const now = new Date();

        payment.status =
          PAYMENT_ATTEMPT_STATUS.PAID;

        payment.isVerified = true;

        payment.verifiedAt = now;

        payment.paidAt = now;

        payment.sslValidationId =
          verifiedTransaction.validationId;

        payment.sslBankTransactionId =
          verifiedTransaction.bankTransactionId;

        payment.paymentMethod =
          verifiedTransaction.paymentMethod;

        payment.gatewayStatus =
          verifiedTransaction.gatewayStatus;

        payment.riskLevel =
          verifiedTransaction.riskLevel;

        payment.riskTitle =
          verifiedTransaction.riskTitle;

        payment.failedAt = null;

        payment.cancelledAt = null;

        payment.failureReason = "";

        // Document save executes Payment
        // schema validation middleware.

        await payment.save({
          session,
        });

        // =====================================
        // Update Collection Request
        // =====================================

        const updateResult =
          await CollectionRequest.updateOne(
            {
              _id:
                request._id,

              customerId:
                payment.customerId,

              requestNumber:
                payment.requestNumber,

              status:
                REQUEST_STATUS.AWAITING_PAYMENT,

              paymentStatus:
                PAYMENT_STATUS.PENDING,

              "pricing.finalFee":
                request.pricing.finalFee,

              "pricing.currency":
                payment.currency,

              updatedAt:
                request.updatedAt,
            },

            {
              $set: {
                status:
                  REQUEST_STATUS.PAID,

                paymentStatus:
                  PAYMENT_STATUS.PAID,
              },

              $push: {
                statusHistory: {
                  status:
                    REQUEST_STATUS.PAID,

                  changedBy: null,

                  note:
                    "Payment verified successfully through SSLCOMMERZ",

                  changedAt: now,
                },
              },
            },

            {
              session,

              runValidators: true,
            }
          );

        if (
          updateResult.matchedCount !== 1 ||

          updateResult.modifiedCount !== 1
        ) {
          throw new AppError(
            409,
            "Collection request changed during payment verification"
          );
        }

        // =====================================
        // Create Customer Notification
        // =====================================

        await createPaymentCompletedNotification(
          payment,
          session
        );

        // All three operations must commit
        // successfully.

        return buildCallbackResult(
          payment,
          false
        );
      },

      {
        readConcern: {
          level: "snapshot",
        },

        writeConcern: {
          w: "majority",
        },

        readPreference: "primary",
      }
    );
  } finally {
    await session.endSession();
  }
};

// =====================================
// Classify Confirmed Terminal Failure
// =====================================

const classifyTerminalFailure = (
  payment: PaymentDocument,

  gatewayTransaction:
    ISSLCommerzValidationResult
): TerminalPaymentFailure | null => {
  if (
    payment.gateway !==
      PAYMENT_GATEWAY.SSLCOMMERZ ||

    gatewayTransaction.transactionId !==
      payment.transactionId ||

    gatewayTransaction.currency !==
      payment.currency ||

    gatewayTransaction.amountInMinorUnits !==
      payment.amountInMinorUnits
  ) {
    return null;
  }

  // No gateway status is currently
  // authorized to release a reservation.

  return (
    CONFIRMED_TERMINAL_FAILURE_STATUSES.get(
      gatewayTransaction.gatewayStatus
    ) ?? null
  );
};

// =====================================
// Atomically Process Terminal Failure
// =====================================

const processTerminalFailure = async (
  transactionId: string,

  gatewayTransaction:
    ISSLCommerzValidationResult
): Promise<IPaymentCallbackResult> => {
  const session =
    await mongoose.startSession();

  try {
    return await session.withTransaction(
      async () => {
        const payment =
          await findPaymentByTransactionId(
            transactionId,
            session
          );

        const request =
          await findAssociatedRequest(
            payment,
            session
          );

        // Never downgrade successful payment.

        if (
          payment.status ===
          PAYMENT_ATTEMPT_STATUS.PAID
        ) {
          verifyAlreadyPaidPayment(
            payment,
            request
          );

          return buildCallbackResult(
            payment,
            true
          );
        }

        // Verify failure classification again
        // using the latest stored payment.

        const outcome =
          classifyTerminalFailure(
            payment,
            gatewayTransaction
          );

        if (!outcome) {
          throw new AppError(
            409,
            "Payment failure cannot be confirmed safely"
          );
        }

        // Repeated terminal callback.

        if (
          payment.status ===
          PAYMENT_ATTEMPT_STATUS.FAILED
        ) {
          return buildCallbackResult(
            payment,
            true
          );
        }

        verifyPendingReservation(
          payment,
          request
        );

        const now = new Date();

        // =====================================
        // Update Payment Failure Information
        // =====================================

        payment.status =
          PAYMENT_ATTEMPT_STATUS.FAILED;

        payment.isVerified = false;

        payment.verifiedAt = null;

        payment.paidAt = null;

        payment.failedAt = now;

        payment.cancelledAt =
          outcome === "CANCELLED"
            ? now
            : null;

        payment.failureReason =
          outcome === "CANCELLED"
            ? PAYMENT_FAILURE_REASON.PAYMENT_CANCELLED
            : PAYMENT_FAILURE_REASON.PAYMENT_FAILED;

        payment.gatewayStatus =
          gatewayTransaction.gatewayStatus;

        await payment.save({
          session,
        });

        // =====================================
        // Release Collection Request Reservation
        // =====================================

        const updateResult =
          await CollectionRequest.updateOne(
            {
              _id:
                request._id,

              customerId:
                payment.customerId,

              requestNumber:
                payment.requestNumber,

              status:
                REQUEST_STATUS.AWAITING_PAYMENT,

              paymentStatus:
                PAYMENT_STATUS.PENDING,

              "pricing.finalFee":
                request.pricing.finalFee,

              "pricing.currency":
                payment.currency,

              updatedAt:
                request.updatedAt,
            },

            {
              $set: {
                paymentStatus:
                  PAYMENT_STATUS.FAILED,
              },
            },

            {
              session,

              runValidators: true,
            }
          );

        if (
          updateResult.matchedCount !== 1 ||

          updateResult.modifiedCount !== 1
        ) {
          throw new AppError(
            409,
            "Collection request changed during payment failure handling"
          );
        }

        // =====================================
        // Create Failure Notification
        // =====================================

        await createPaymentFailedNotification(
          payment,
          outcome,
          session
        );

        return buildCallbackResult(
          payment,
          false
        );
      },

      {
        readConcern: {
          level: "snapshot",
        },

        writeConcern: {
          w: "majority",
        },

        readPreference: "primary",
      }
    );
  } finally {
    await session.endSession();
  }
};

// =====================================
// Independently Validate Gateway Payment
// =====================================

const validateGatewayPayment = async (
  payment: PaymentDocument,

  validationId: string
): Promise<IPaymentCallbackResult> => {
  // Gateway HTTP request intentionally
  // occurs outside MongoDB transactions.

  const gatewayTransaction =
    await SSLCommerzService.validatePayment({
      validationId,
    });

  const verification =
    verifyPaymentTransaction(
      payment,
      gatewayTransaction,
      validationId
    );

  if (!verification.success) {
    throw new AppError(
      409,
      verification.message
    );
  }

  return processVerifiedPayment(
    payment.transactionId,
    gatewayTransaction,
    validationId
  );
};

// =====================================
// Reconcile Payment Using Transaction Query
// =====================================

const reconcilePayment = async (
  payment: PaymentDocument
): Promise<IPaymentCallbackResult> => {
  const queryResult =
    await SSLCommerzService.queryTransaction({
      transactionId:
        payment.transactionId,
    });

  // =====================================
  // Detect Successful Gateway Transactions
  // =====================================

  const successfulTransactions =
    queryResult.transactions.filter(
      (transaction) =>
        isSuccessfulGatewayStatus(
          transaction.gatewayStatus
        )
    );

  if (
    successfulTransactions.length > 1
  ) {
    throw new AppError(
      409,
      "Multiple successful gateway transactions require reconciliation"
    );
  }

  if (
    successfulTransactions.length === 1
  ) {
    const transaction =
      successfulTransactions[0];

    if (
      !transaction ||
      !transaction.validationId
    ) {
      throw new AppError(
        502,
        "Gateway did not return a validation reference"
      );
    }

    // A successful query is followed by
    // independent validation using val_id.

    return validateGatewayPayment(
      payment,
      transaction.validationId
    );
  }

  // =====================================
  // Check Definitive Terminal Failure
  // =====================================

  if (
    queryResult.transactionCount === 1
  ) {
    const transaction =
      queryResult.transactions[0];

    if (
      transaction &&
      classifyTerminalFailure(
        payment,
        transaction
      )
    ) {
      return processTerminalFailure(
        payment.transactionId,
        transaction
      );
    }
  }

  // =====================================
  // Preserve Uncertain Payment Reservation
  // =====================================

  // No definitive successful or terminal
  // failed transaction has been established.
  //
  // Do not release the payment reservation.
  //
  // Reload to account for a concurrent
  // callback that may have completed.

  const currentPayment =
    await findPaymentByTransactionId(
      payment.transactionId
    );

  if (
    currentPayment.status ===
    PAYMENT_ATTEMPT_STATUS.PAID
  ) {
    return getAlreadyPaidResult(
      currentPayment.transactionId
    );
  }

  return buildCallbackResult(
    currentPayment,
    currentPayment.status !==
      PAYMENT_ATTEMPT_STATUS.PENDING
  );
};

// =====================================
// Common Gateway Callback Processor
// =====================================

const processCallback = async (
  source: PaymentCallbackSource,

  payload: SSLCommerzCallbackInput
): Promise<IPaymentCallbackResult> => {
  // =====================================
  // Find Existing Payment
  // =====================================

  const payment =
    await findPaymentByTransactionId(
      payload.tran_id
    );

  // =====================================
  // Handle Already Successful Payment
  // =====================================

  if (
    payment.status ===
    PAYMENT_ATTEMPT_STATUS.PAID
  ) {
    return getAlreadyPaidResult(
      payment.transactionId
    );
  }

  // =====================================
  // Handle Previously Failed Payment
  // =====================================

  if (
    payment.status ===
    PAYMENT_ATTEMPT_STATUS.FAILED
  ) {
    // Do not automatically resurrect a
    // failed attempt because a newer
    // payment attempt may already exist.

    if (
      source === "SUCCESS" ||
      source === "IPN" ||
      payload.val_id
    ) {
      throw new AppError(
        409,
        "Previously failed payment requires reconciliation"
      );
    }

    return buildCallbackResult(
      payment,
      true
    );
  }

  // =====================================
  // Handle Pending Payment
  // =====================================

  if (
    payment.status !==
    PAYMENT_ATTEMPT_STATUS.PENDING
  ) {
    throw new AppError(
      409,
      "Payment attempt has an unsupported status"
    );
  }

  // =====================================
  // Successful Payment Callback
  // =====================================

  if (source === "SUCCESS") {
    if (!payload.val_id) {
      throw new AppError(
        400,
        "Payment validation ID is required"
      );
    }

    return validateGatewayPayment(
      payment,
      payload.val_id
    );
  }

  // =====================================
  // IPN With Validation Reference
  // =====================================

  if (
    source === "IPN" &&
    payload.val_id
  ) {
    return validateGatewayPayment(
      payment,
      payload.val_id
    );
  }

  // =====================================
  // Failure, Cancellation or IPN Without
  // Validation Reference
  // =====================================

  // The callback source and payload status
  // do not establish the payment outcome.
  //
  // Independently query the transaction.

  return reconcilePayment(
    payment
  );
};

// =====================================
// Process Success Callback
// =====================================

const handleSuccess = async (
  payload: SSLCommerzCallbackInput
): Promise<IPaymentCallbackResult> => {
  return processCallback(
    "SUCCESS",
    payload
  );
};

// =====================================
// Process Failure Callback
// =====================================

const handleFailure = async (
  payload: SSLCommerzCallbackInput
): Promise<IPaymentCallbackResult> => {
  return processCallback(
    "FAIL",
    payload
  );
};

// =====================================
// Process Cancellation Callback
// =====================================

const handleCancellation = async (
  payload: SSLCommerzCallbackInput
): Promise<IPaymentCallbackResult> => {
  return processCallback(
    "CANCEL",
    payload
  );
};

// =====================================
// Process Instant Payment Notification
// =====================================

const handleIPN = async (
  payload: SSLCommerzCallbackInput
): Promise<IPaymentCallbackResult> => {
  return processCallback(
    "IPN",
    payload
  );
};

// =====================================
// Export Payment Callback Service
// =====================================

export const PaymentCallbackService = {
  handleSuccess,

  handleFailure,

  handleCancellation,

  handleIPN,
};
