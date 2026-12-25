
import type { Connection } from "mongoose";

type Db = NonNullable<Connection["db"]>;

import {
  PAYMENT_GATEWAY,
  PAYMENT_CURRENCY,
  PAYMENT_ATTEMPT_STATUS,
  PAYMENT_FAILURE_REASON,
} from "../constants/payment.js";

import {
  REQUEST_STATUS,
  PAYMENT_STATUS,
  NOTIFICATION_TYPE,
} from "../constants/statuses.js";

import {
  CollectionFee,
} from "./collectionFee.js";

// =====================================
// Payment Consistency Audit
// =====================================

const auditPaymentConsistency = async (
  db: Db
) => {
  const payments =
    db.collection("payments");

  const requests =
    db.collection("collection_requests");

  const notifications =
    db.collection("notifications");

  const result = {
    invalidPaymentAmounts: 0,

    unsupportedPaymentValues: 0,

    invalidPaymentLifecycle: 0,

    unsafeFailedPayments: 0,

    orphanedPayments: 0,

    paymentOwnershipMismatches: 0,

    paymentRequestNumberMismatches: 0,

    paymentFeeMismatches: 0,

    inconsistentRequestStates: 0,

    requestsWithoutMatchingPayment: 0,

    missingCompletionNotifications: 0,

    duplicateCompletionNotifications: 0,

    duplicateTransactionIds: 0,

    duplicateSessionKeys: 0,

    duplicateValidationIds: 0,
  };

  // =====================================
  // Detect Duplicate References
  // =====================================

  const countDuplicateReferences = async (
    field: string
  ): Promise<number> => {
    const duplicates =
      await payments.aggregate([
        {
          $match: {
            [field]: {
              $type: "string",
            },
          },
        },
        {
          $group: {
            _id: `$${field}`,

            count: {
              $sum: 1,
            },
          },
        },
        {
          $match: {
            count: {
              $gt: 1,
            },
          },
        },
        {
          $count: "count",
        },
      ]).toArray();

    return duplicates[0]?.count ?? 0;
  };

  result.duplicateTransactionIds =
    await countDuplicateReferences(
      "transactionId"
    );

  result.duplicateSessionKeys =
    await countDuplicateReferences(
      "sslSessionKey"
    );

  result.duplicateValidationIds =
    await countDuplicateReferences(
      "sslValidationId"
    );

  // =====================================
  // Audit Individual Payment Records
  // =====================================

  const paymentCursor = payments.find(
    {},
    {
      projection: {
        requestId: 1,
        requestNumber: 1,
        customerId: 1,
        amount: 1,
        amountInMinorUnits: 1,
        currency: 1,
        gateway: 1,
        transactionId: 1,
        sslSessionKey: 1,
        sslValidationId: 1,
        sslBankTransactionId: 1,
        gatewayPageUrl: 1,
        gatewayStatus: 1,
        riskLevel: 1,
        status: 1,
        isVerified: 1,
        verifiedAt: 1,
        paidAt: 1,
        failedAt: 1,
        cancelledAt: 1,
        failureReason: 1,
      },
    }
  );

  for await (const payment of paymentCursor) {
    // =====================================
    // Validate Payment Amount
    // =====================================

    try {
      if (
        typeof payment.amount !== "number" ||

        payment.amount <= 0 ||

        !Number.isSafeInteger(
          payment.amountInMinorUnits
        ) ||

        CollectionFee.toMinorUnits(
          payment.amount
        ) !== payment.amountInMinorUnits
      ) {
        result.invalidPaymentAmounts++;
      }
    } catch {
      result.invalidPaymentAmounts++;
    }

    // =====================================
    // Validate Supported Values
    // =====================================

    if (
      payment.gateway !==
        PAYMENT_GATEWAY.SSLCOMMERZ ||

      payment.currency !==
        PAYMENT_CURRENCY.BDT ||

      !Object.values(
        PAYMENT_ATTEMPT_STATUS
      ).includes(payment.status) ||

      typeof payment.transactionId !== "string" ||

      !payment.transactionId.trim()
    ) {
      result.unsupportedPaymentValues++;
    }

    // =====================================
    // Validate Payment Lifecycle
    // =====================================

    let invalidLifecycle = false;

    const isValidDate = (
      value: unknown
    ): boolean =>
      value instanceof Date &&
      Number.isFinite(value.getTime());

    if (
      payment.status ===
      PAYMENT_ATTEMPT_STATUS.PAID
    ) {
      invalidLifecycle =
        payment.isVerified !== true ||

        typeof payment.sslValidationId !==
          "string" ||

        !payment.sslValidationId.trim() ||

        !isValidDate(payment.verifiedAt) ||

        !isValidDate(payment.paidAt) ||

        payment.failedAt !== null ||

        payment.cancelledAt !== null ||

        payment.failureReason !== "" ||

        payment.riskLevel !== "0" ||

        !["VALID", "VALIDATED"].includes(
          payment.gatewayStatus
        );
    }

    else if (
      payment.status ===
      PAYMENT_ATTEMPT_STATUS.PENDING
    ) {
      invalidLifecycle =
        payment.isVerified !== false ||

        payment.verifiedAt !== null ||

        payment.paidAt !== null ||

        payment.failedAt !== null ||

        payment.cancelledAt !== null ||

        payment.failureReason !== "";
    }

    else if (
      payment.status ===
      PAYMENT_ATTEMPT_STATUS.FAILED
    ) {
      invalidLifecycle =
        payment.isVerified !== false ||

        payment.verifiedAt !== null ||

        payment.paidAt !== null ||

        !isValidDate(payment.failedAt) ||

        typeof payment.failureReason !==
          "string" ||

        !payment.failureReason.trim();

      // Only locally confirmed, non-dispatched
      // initiation failures are currently
      // eligible for safe reservation release.

      if (
        payment.failureReason !==
          PAYMENT_FAILURE_REASON
            .GATEWAY_INITIATION_FAILED ||

        payment.sslSessionKey !== null ||

        payment.sslValidationId !== null ||

        payment.sslBankTransactionId !== null ||

        payment.gatewayPageUrl !== null ||

        payment.gatewayStatus !== null ||

        payment.cancelledAt !== null
      ) {
        result.unsafeFailedPayments++;
      }
    }

    if (invalidLifecycle) {
      result.invalidPaymentLifecycle++;
    }

    // =====================================
    // Verify Associated Collection Request
    // =====================================

    const request =
      await requests.findOne(
        {
          _id: payment.requestId,
        },
        {
          projection: {
            customerId: 1,
            requestNumber: 1,
            status: 1,
            paymentStatus: 1,
            pricing: 1,
          },
        }
      );

    if (!request) {
      result.orphanedPayments++;
      continue;
    }

    if (
      payment.customerId !==
      request.customerId
    ) {
      result.paymentOwnershipMismatches++;
    }

    if (
      payment.requestNumber !==
      request.requestNumber
    ) {
      result.paymentRequestNumberMismatches++;
    }

    // =====================================
    // Verify Confirmed Collection Fee
    // =====================================

    try {
      if (
        typeof request.pricing?.finalFee !==
          "number" ||

        request.pricing?.currency !==
          payment.currency ||

        CollectionFee.toMinorUnits(
          request.pricing.finalFee
        ) !== payment.amountInMinorUnits
      ) {
        result.paymentFeeMismatches++;
      }
    } catch {
      result.paymentFeeMismatches++;
    }

    // =====================================
    // Verify Active Payment State
    // =====================================

    if (
      payment.status ===
      PAYMENT_ATTEMPT_STATUS.PENDING
    ) {
      if (
        request.status !==
          REQUEST_STATUS.AWAITING_PAYMENT ||

        request.paymentStatus !==
          PAYMENT_STATUS.PENDING
      ) {
        result.inconsistentRequestStates++;
      }
    }

    // =====================================
    // Verify Successful Payment State
    // =====================================

    if (
      payment.status ===
      PAYMENT_ATTEMPT_STATUS.PAID
    ) {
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
        result.inconsistentRequestStates++;
      }

      // =====================================
      // Verify Completion Notification
      // =====================================

      const notificationCount =
        await notifications.countDocuments({
          userId: payment.customerId,

          requestId: payment.requestId,

          type:
            NOTIFICATION_TYPE.PAYMENT_COMPLETED,
        });

      if (notificationCount === 0) {
        result.missingCompletionNotifications++;
      }

      if (notificationCount > 1) {
        result.duplicateCompletionNotifications++;
      }
    }
  }

  // =====================================
  // Verify Collection Request Payment States
  // =====================================

  const requestCursor = requests.find(
    {
      $or: [
        {
          paymentStatus: {
            $in: [
              PAYMENT_STATUS.PENDING,
              PAYMENT_STATUS.PAID,
              PAYMENT_STATUS.FAILED,
            ],
          },
        },
        {
          status: {
            $in: [
              REQUEST_STATUS.PAID,
              REQUEST_STATUS.COMPLETED,
            ],
          },
        },
      ],
    },
    {
      projection: {
        customerId: 1,
        status: 1,
        paymentStatus: 1,
      },
    }
  );

  for await (const request of requestCursor) {
    const paymentFilter = {
      requestId: request._id,

      customerId: request.customerId,
    };

    if (
      (
        request.status === REQUEST_STATUS.PAID ||

        request.status === REQUEST_STATUS.COMPLETED
      ) &&

      request.paymentStatus !== PAYMENT_STATUS.PAID
    ) {
      result.inconsistentRequestStates++;
    }

    if (
      request.paymentStatus ===
      PAYMENT_STATUS.PAID
    ) {
      const matchingPayments =
        await payments.countDocuments({
          ...paymentFilter,

          status:
            PAYMENT_ATTEMPT_STATUS.PAID,

          isVerified: true,
        });

      if (matchingPayments !== 1) {
        result.requestsWithoutMatchingPayment++;
      }
    }

    else if (
      request.paymentStatus ===
      PAYMENT_STATUS.PENDING
    ) {
      const matchingPayments =
        await payments.countDocuments({
          ...paymentFilter,

          status:
            PAYMENT_ATTEMPT_STATUS.PENDING,

          isVerified: false,
        });

      if (matchingPayments !== 1) {
        result.requestsWithoutMatchingPayment++;
      }
    }

    else if (
      request.paymentStatus ===
      PAYMENT_STATUS.FAILED
    ) {
      const failedPayments =
        await payments.countDocuments({
          ...paymentFilter,

          status:
            PAYMENT_ATTEMPT_STATUS.FAILED,
        });

      const activePayments =
        await payments.countDocuments({
          requestId: request._id,

          status: {
            $in: [
              PAYMENT_ATTEMPT_STATUS.PENDING,
              PAYMENT_ATTEMPT_STATUS.PAID,
            ],
          },
        });

      if (
        failedPayments === 0 ||

        activePayments !== 0
      ) {
        result.requestsWithoutMatchingPayment++;
      }

      if (
        request.status !==
        REQUEST_STATUS.AWAITING_PAYMENT
      ) {
        result.inconsistentRequestStates++;
      }
    }
  }

  return result;
};

// =====================================
// Export Payment Consistency Audit
// =====================================

export default auditPaymentConsistency;
