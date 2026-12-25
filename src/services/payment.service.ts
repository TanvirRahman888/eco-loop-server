import mongoose from "mongoose";

import type { ClientSession } from "mongoose";

import Payment from "../models/Payment.js";

import CollectionRequest from "../models/CollectionRequest.js";

import sslcommerzConfig from "../config/sslcommerz.js";

import { REQUEST_STATUS, PAYMENT_STATUS } from "../constants/statuses.js";

import {
  PAYMENT_GATEWAY,
  PAYMENT_CURRENCY,
  PAYMENT_ATTEMPT_STATUS,
  PAYMENT_FAILURE_REASON,
} from "../constants/payment.js";

import type { ICollectionRequest } from "../interfaces/collectionRequest.interface.js";

import type { IPaymentInitiationResult } from "../interfaces/payment.interface.js";

import type {
  ISSLCommerzSessionInput,
  ISSLCommerzSessionResult,
} from "../interfaces/sslcommerz.interface.js";

import type { InitiatePaymentInput } from "../validations/payment.validation.js";

import { SSLCommerzValidation } from "../validations/sslcommerz.validation.js";

import { SSLCommerzService } from "./sslcommerz.service.js";

import { CollectionFee } from "../utils/collectionFee.js";

import { generateTransactionId } from "../utils/generateTransactionId.js";

import AppError from "../utils/AppError.js";

import SSLCommerzError from "../utils/SSLCommerzError.js";

// =====================================
// Find Customer-Owned Collection Request
// =====================================

const getOwnedCollectionRequest = async (
  requestId: string,
  customerId: string,
  session?: ClientSession,
) => {
  const query = CollectionRequest.findOne({
    _id: requestId,
    customerId,
  });

  if (session) {
    query.session(session);
  }

  const request = await query.exec();

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  return request;
};

// =====================================
// Validate Request Payment Eligibility
// =====================================

const validateRequestEligibility = (request: ICollectionRequest): void => {
  if (request.paymentStatus === PAYMENT_STATUS.PAID) {
    throw new AppError(409, "This collection request has already been paid");
  }

  if (request.status !== REQUEST_STATUS.AWAITING_PAYMENT) {
    throw new AppError(409, "Collection request is not awaiting payment");
  }

  if (request.paymentStatus === PAYMENT_STATUS.PENDING) {
    throw new AppError(409, "A payment attempt is already pending");
  }

  if (
    request.paymentStatus !== PAYMENT_STATUS.UNPAID &&
    request.paymentStatus !== PAYMENT_STATUS.FAILED
  ) {
    throw new AppError(409, "Collection request is not eligible for payment");
  }

  if (
    !request.collectionDetails.collectedAt ||
    request.pricing.totalActualWeight === null
  ) {
    throw new AppError(409, "Waste collection has not been confirmed");
  }

  if (request.pricing.finalFee === null) {
    throw new AppError(409, "Final collection fee has not been confirmed");
  }
};

// =====================================
// Validate Confirmed Payment Amount
// =====================================

const validatePaymentAmount = (request: ICollectionRequest): number => {
  const { finalFee, currency } = request.pricing;

  if (currency !== PAYMENT_CURRENCY.BDT) {
    throw new AppError(422, "Unsupported payment currency");
  }

  if (finalFee === null || !Number.isFinite(finalFee) || finalFee <= 0) {
    throw new AppError(
      422,
      "Final collection fee must be a positive finite amount",
    );
  }

  let amountInMinorUnits: number;

  try {
    amountInMinorUnits = CollectionFee.toMinorUnits(finalFee);
  } catch {
    throw new AppError(
      422,
      "Final collection fee has invalid monetary precision",
    );
  }

  const minAmountInMinorUnits = CollectionFee.toMinorUnits(
    sslcommerzConfig.limits.minAmount,
  );

  const maxAmountInMinorUnits = CollectionFee.toMinorUnits(
    sslcommerzConfig.limits.maxAmount,
  );

  if (amountInMinorUnits < minAmountInMinorUnits) {
    throw new AppError(
      422,
      `Minimum supported payment amount is ${sslcommerzConfig.limits.minAmount} BDT`,
    );
  }

  if (amountInMinorUnits > maxAmountInMinorUnits) {
    throw new AppError(
      422,
      `Maximum supported payment amount is ${sslcommerzConfig.limits.maxAmount} BDT`,
    );
  }

  return amountInMinorUnits;
};

// =====================================
// Prevent Existing Active or Paid Payment
// =====================================


const ensureNoActivePayment = async (
  requestId: string,
  session?: ClientSession,
): Promise<void> => {
  // =====================================
  // Prevent Pending or Successful Payments
  // =====================================

  const activePaymentQuery = Payment.findOne({
    requestId,

    status: {
      $in: [
        PAYMENT_ATTEMPT_STATUS.PENDING,
        PAYMENT_ATTEMPT_STATUS.PAID,
      ],
    },
  }).select("status");

  if (session) {
    activePaymentQuery.session(session);
  }

  const existingPayment =
    await activePaymentQuery.exec();

  if (existingPayment) {
    if (
      existingPayment.status ===
      PAYMENT_ATTEMPT_STATUS.PAID
    ) {
      throw new AppError(
        409,
        "A successful payment already exists for this collection request"
      );
    }

    throw new AppError(
      409,
      "An active payment attempt already exists for this collection request"
    );
  }

  // =====================================
  // Prevent Unsafe Payment Retries
  // =====================================

  const unsafeFailureQuery = Payment.exists({
    requestId,

    status:
      PAYMENT_ATTEMPT_STATUS.FAILED,

    $or: [
      {
        failureReason: {
          $ne:
            PAYMENT_FAILURE_REASON.GATEWAY_INITIATION_FAILED,
        },
      },

      {
        gateway: {
          $ne: PAYMENT_GATEWAY.SSLCOMMERZ,
        },
      },

      {
        isVerified: {
          $ne: false,
        },
      },

      {
        failedAt: null,
      },

      {
        sslSessionKey: {
          $ne: null,
        },
      },

      {
        sslValidationId: {
          $ne: null,
        },
      },

      {
        sslBankTransactionId: {
          $ne: null,
        },
      },

      {
        gatewayPageUrl: {
          $ne: null,
        },
      },

      {
        verifiedAt: {
          $ne: null,
        },
      },

      {
        paidAt: {
          $ne: null,
        },
      },

      {
        cancelledAt: {
          $ne: null,
        },
      },
    ],
  });

  if (session) {
    unsafeFailureQuery.session(session);
  }

  const unsafeFailure =
    await unsafeFailureQuery.exec();

  if (unsafeFailure) {
    throw new AppError(
      409,
      "A previous payment attempt requires reconciliation before retrying"
    );
  }
};


// =====================================
// Prepare Gateway Session Information
// =====================================

const preparePaymentSessionInput = (
  request: ICollectionRequest,
  amountInMinorUnits: number,
): ISSLCommerzSessionInput => {
  const sessionInput: ISSLCommerzSessionInput = {
    transactionId: generateTransactionId(),

    requestNumber: request.requestNumber,

    amountInMinorUnits,

    currency: PAYMENT_CURRENCY.BDT,

    customer: {
      name: request.customer.name,

      email: request.customer.email,

      phone: request.customer.phone,

      address: request.pickup.address,

      city: request.pickup.city,
    },
  };

  const parsedInput =
    SSLCommerzValidation.sessionInputSchema.safeParse(sessionInput);

  if (!parsedInput.success) {
    throw new AppError(
      422,
      "Collection request contains invalid payment session information",
    );
  }

  return parsedInput.data;
};

// =====================================
// Check Complete Payment Eligibility
// =====================================

const checkPaymentEligibility = async (
  customerId: string,
  input: InitiatePaymentInput,
  session?: ClientSession,
) => {
  const request = await getOwnedCollectionRequest(
    input.requestId,
    customerId,
    session,
  );

  validateRequestEligibility(request);

  const amountInMinorUnits = validatePaymentAmount(request);

  await ensureNoActivePayment(request._id.toString(), session);

  const sessionInput = preparePaymentSessionInput(request, amountInMinorUnits);

  return {
    request,

    amount: CollectionFee.fromMinorUnits(amountInMinorUnits),

    amountInMinorUnits,

    sessionInput,
  };
};

// =====================================
// Detect Duplicate Database Key Error
// =====================================

const isDuplicateKeyError = (
  error: unknown,
): error is {
  code: number;
  keyPattern?: Record<string, number>;
} => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};

// =====================================
// Atomically Reserve Payment Attempt
// =====================================

const reservePaymentAttempt = async (
  customerId: string,
  input: InitiatePaymentInput,
) => {
  const session = await mongoose.startSession();

  try {
    const reservation = await session.withTransaction(
      async () => {
        const { request, amount, amountInMinorUnits, sessionInput } =
          await checkPaymentEligibility(customerId, input, session);

        // Create pending payment

        const payment = new Payment({
          requestId: request._id,

          requestNumber: request.requestNumber,

          customerId: request.customerId,

          amount,

          amountInMinorUnits,

          currency: PAYMENT_CURRENCY.BDT,

          gateway: PAYMENT_GATEWAY.SSLCOMMERZ,

          transactionId: sessionInput.transactionId,

          status: PAYMENT_ATTEMPT_STATUS.PENDING,

          isVerified: false,
        });

        await payment.save({
          session,
        });

        // Reserve collection request

        const updateResult = await CollectionRequest.updateOne(
          {
            _id: request._id,

            customerId,

            status: REQUEST_STATUS.AWAITING_PAYMENT,

            paymentStatus: request.paymentStatus,

            "pricing.finalFee": request.pricing.finalFee,

            "pricing.currency": PAYMENT_CURRENCY.BDT,

            updatedAt: request.updatedAt,
          },

          {
            $set: {
              paymentStatus: PAYMENT_STATUS.PENDING,
            },
          },

          {
            session,

            runValidators: true,
          },
        );

        if (
          updateResult.matchedCount !== 1 ||
          updateResult.modifiedCount !== 1
        ) {
          throw new AppError(
            409,
            "Collection request changed during payment initiation",
          );
        }

        return {
          paymentId: payment._id.toString(),

          requestId: request._id.toString(),

          requestNumber: request.requestNumber,

          customerId: request.customerId,

          transactionId: payment.transactionId,

          amount: payment.amount,

          amountInMinorUnits: payment.amountInMinorUnits,

          currency: payment.currency,

          gateway: payment.gateway,

          status: payment.status,

          sessionInput,
        };
      },

      {
        readConcern: {
          level: "snapshot",
        },

        writeConcern: {
          w: "majority",
        },

        readPreference: "primary",
      },
    );

    return reservation;
  } catch (error: unknown) {
    if (isDuplicateKeyError(error)) {
      if (error.keyPattern?.requestId === 1) {
        throw new AppError(
          409,
          "An active or successful payment already exists for this collection request",
        );
      }

      throw new AppError(500, "Unable to reserve payment attempt");
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

// =====================================
// Payment Reservation Type
// =====================================

type PaymentReservation = Awaited<ReturnType<typeof reservePaymentAttempt>>;


// =====================================
// Atomically Mark Payment Initiation
// As Failed
// =====================================

const markPaymentInitiationFailed = async (
  reservation: PaymentReservation,
  error: SSLCommerzError
): Promise<void> => {
  // =====================================
  // Verify Safe Failure Classification
  // =====================================

  if (
    !(error instanceof SSLCommerzError) ||
    !error.canReleaseReservation
  ) {
    throw new AppError(
      409,
      "Payment reservation cannot be safely released"
    );
  }

  // =====================================
  // Start MongoDB Transaction
  // =====================================

  const session =
    await mongoose.startSession();

  try {
    await session.withTransaction(
      async () => {
        // =====================================
        // Find Reserved Pending Payment
        // =====================================

        const payment =
          await Payment.findOne({
            _id: reservation.paymentId,

            requestId:
              reservation.requestId,

            customerId:
              reservation.customerId,

            transactionId:
              reservation.transactionId,

            gateway:
              PAYMENT_GATEWAY.SSLCOMMERZ,

            status:
              PAYMENT_ATTEMPT_STATUS.PENDING,

            isVerified: false,

            verifiedAt: null,

            paidAt: null,

            failedAt: null,

            cancelledAt: null,

            sslSessionKey: null,

            sslValidationId: null,

            sslBankTransactionId: null,

            gatewayPageUrl: null,

            gatewayStatus: null,
          }).session(session);

        // =====================================
        // Protect Changed Payment Records
        // =====================================

        if (!payment) {
          throw new AppError(
            409,
            "Payment attempt cannot be safely marked as failed"
          );
        }

        // =====================================
        // Update Payment Failure Information
        // =====================================

        payment.status =
          PAYMENT_ATTEMPT_STATUS.FAILED;

        payment.failedAt =
          new Date();

        payment.failureReason =
          PAYMENT_FAILURE_REASON.GATEWAY_INITIATION_FAILED;

        // Document save executes existing
        // Payment model validation.

        await payment.save({
          session,
        });

        // =====================================
        // Release Collection Request
        // Payment Reservation
        // =====================================

        const updateResult =
          await CollectionRequest.updateOne(
            {
              _id:
                reservation.requestId,

              customerId:
                reservation.customerId,

              requestNumber:
                reservation.requestNumber,

              status:
                REQUEST_STATUS.AWAITING_PAYMENT,

              paymentStatus:
                PAYMENT_STATUS.PENDING,

              "pricing.finalFee":
                reservation.amount,

              "pricing.currency":
                reservation.currency,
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

        // =====================================
        // Verify Collection Request Update
        // =====================================

        if (
          updateResult.matchedCount !== 1 ||
          updateResult.modifiedCount !== 1
        ) {
          throw new AppError(
            409,
            "Collection request changed during payment failure handling"
          );
        }

        // Both operations must succeed
        // before the transaction commits.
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
    // Always release MongoDB session.

    await session.endSession();
  }
};


// =====================================
// Persist Gateway Session Information
// =====================================

const persistGatewaySession = async (
  reservation: PaymentReservation,
  gatewaySession: ISSLCommerzSessionResult,
): Promise<IPaymentInitiationResult> => {
  // Verify transaction reference

  if (gatewaySession.transactionId !== reservation.transactionId) {
    throw new AppError(
      502,
      "Payment gateway returned a mismatched transaction reference",
    );
  }

  // Save gateway session only if the
  // reserved payment is still pending

  const payment = await Payment.findOneAndUpdate(
    {
      _id: reservation.paymentId,

      requestId: reservation.requestId,

      customerId: reservation.customerId,

      transactionId: reservation.transactionId,

      status: PAYMENT_ATTEMPT_STATUS.PENDING,

      isVerified: false,

      sslSessionKey: null,

      gatewayPageUrl: null,
    },

    {
      $set: {
        sslSessionKey: gatewaySession.sessionKey,

        gatewayPageUrl: gatewaySession.gatewayPageUrl,

        gatewayStatus: gatewaySession.gatewayStatus,
      },
    },

    {
      returnDocument: "after",

      runValidators: true,

      writeConcern: {
        w: "majority",
      },
    },
  );

  // Never overwrite a changed or
  // already verified payment

  if (!payment) {
    throw new AppError(
      409,
      "Payment attempt changed during gateway session creation",
    );
  }

  if (!payment.gatewayPageUrl) {
    throw new AppError(500, "Payment checkout URL could not be saved");
  }

  // Return only public payment data

  return {
    paymentId: payment._id.toString(),

    requestId: payment.requestId.toString(),

    requestNumber: payment.requestNumber,

    transactionId: payment.transactionId,

    amount: payment.amount,

    currency: payment.currency,

    gateway: payment.gateway,

    status: payment.status,

    gatewayPageUrl: payment.gatewayPageUrl,
  };
};

// =====================================
// Initiate SSLCOMMERZ Payment
// =====================================

const initiatePayment = async (
  customerId: string,
  input: InitiatePaymentInput
): Promise<IPaymentInitiationResult> => {
  // =====================================
  // Phase 1: Reserve Payment Attempt
  // =====================================

  const reservation =
    await reservePaymentAttempt(
      customerId,
      input
    );

  // =====================================
  // Phase 2: Create Gateway Session
  // =====================================

  let gatewaySession:
    ISSLCommerzSessionResult;

  try {
    gatewaySession =
      await SSLCommerzService.createSession(
        reservation.sessionInput
      );
  } catch (error: unknown) {
    // =====================================
    // Handle Confirmed Safe Failures
    // =====================================

    if (
      error instanceof SSLCommerzError &&
      error.canReleaseReservation
    ) {
      try {
        // Atomically mark both Payment and
        // CollectionRequest payment status
        // as FAILED.

        await markPaymentInitiationFailed(
          reservation,
          error
        );
      } catch {
        // =====================================
        // Handle Failure Recovery Errors
        // =====================================

        // The recovery transaction could not
        // be confirmed. Do not assume that
        // the reservation has been released.

        // Never perform an unconditional
        // update or create another payment
        // attempt here.

        throw new AppError(
          500,
          "Unable to confirm payment initiation failure recovery"
        );
      }
    }

    // =====================================
    // Propagate Original Gateway Error
    // =====================================

    // Safe failure:
    // The failure transaction has committed.

    // Uncertain failure:
    // The payment reservation remains pending.

    // Unexpected failure:
    // No automatic reservation release.

    throw error;
  }

  // =====================================
  // Phase 3: Persist Gateway Session
  // =====================================

  // Intentionally outside the gateway
  // session creation try-catch block.

  // If persistence fails, a payable gateway
  // session may already exist. Therefore,
  // the reservation must not be released
  // through initiation failure handling.

  const result =
    await persistGatewaySession(
      reservation,
      gatewaySession
    );

  // =====================================
  // Return Payment Initiation Result
  // =====================================

  return result;
};


// =====================================
// Export Payment Service
// =====================================

export const PaymentService = {
  checkPaymentEligibility,

  reservePaymentAttempt,

  initiatePayment,
};
