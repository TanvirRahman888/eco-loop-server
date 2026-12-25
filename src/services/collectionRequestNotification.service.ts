import type { Types, ClientSession } from "mongoose";

import { NOTIFICATION_TYPE } from "../constants/statuses.js";

import type { NotificationType } from "../constants/statuses.js";

import { NotificationService } from "./notification.service.js";

// =====================================
// Collection Request Notification Source
// =====================================

interface IRequestNotificationSource {
  _id: Types.ObjectId;

  requestNumber: string;

  customerId: string;

  operatorId: string | null;
}

// =====================================
// Shared Notification Creation
// =====================================

const notifyRecipients = async (
  recipientIds: readonly (string | null)[],

  request: IRequestNotificationSource,

  type: NotificationType,

  title: string,

  message: string,

  session: ClientSession,
): Promise<void> => {
  // Remove empty and duplicate recipients.

  const uniqueRecipientIds = [
    ...new Set(
      recipientIds.filter(
        (id): id is string => typeof id === "string" && id.trim() !== "",
      ),
    ),
  ];

  // Execute sequentially because parallel
  // operations are unsupported within
  // the same MongoDB transaction.

  for (const userId of uniqueRecipientIds) {
    await NotificationService.createNotification(
      {
        userId,

        type,

        title,

        message,

        requestId: request._id,

        link: "",
      },

      session,
    );
  }
};

// =====================================
// New Collection Request
// =====================================

const notifyNewRequest = async (
  request: IRequestNotificationSource,

  adminIds: readonly string[],

  session: ClientSession,
): Promise<void> => {
  await notifyRecipients(
    adminIds,

    request,

    NOTIFICATION_TYPE.NEW_REQUEST,

    "New collection request",

    `Collection request ${request.requestNumber} has been submitted and is awaiting approval.`,

    session,
  );
};

// =====================================
// Request Approved
// =====================================

const notifyRequestApproved = async (
  request: IRequestNotificationSource,

  session: ClientSession,
): Promise<void> => {
  await notifyRecipients(
    [request.customerId],

    request,

    NOTIFICATION_TYPE.REQUEST_APPROVED,

    "Collection request approved",

    `Your collection request ${request.requestNumber} has been approved and an operator has been assigned.`,

    session,
  );
};

// =====================================
// Operator Assigned
// =====================================

const notifyOperatorAssigned = async (
  request: IRequestNotificationSource,

  session: ClientSession,
): Promise<void> => {
  await notifyRecipients(
    [request.operatorId],

    request,

    NOTIFICATION_TYPE.OPERATOR_ASSIGNED,

    "New collection assignment",

    `You have been assigned to collection request ${request.requestNumber}. Please review the request and arrange the pickup.`,

    session,
  );
};

// =====================================
// Request Rejected
// =====================================

const notifyRequestRejected = async (
  request: IRequestNotificationSource,

  session: ClientSession,
): Promise<void> => {
  await notifyRecipients(
    [request.customerId, request.operatorId],

    request,

    NOTIFICATION_TYPE.REQUEST_REJECTED,

    "Collection request rejected",

    `Collection request ${request.requestNumber} has been rejected. Please review the request details for more information.`,

    session,
  );
};

// =====================================
// Operator Reassigned
// =====================================

const notifyOperatorReassigned = async (
  request: IRequestNotificationSource,

  previousOperatorId: string,

  session: ClientSession,
): Promise<void> => {
  // Notify the newly assigned operator.

  await notifyOperatorAssigned(
    request,

    session,
  );

  // Notify the previous operator.

  await notifyRecipients(
    [previousOperatorId],

    request,

    NOTIFICATION_TYPE.OPERATOR_ASSIGNED,

    "Collection assignment changed",

    `You are no longer assigned to collection request ${request.requestNumber}.`,

    session,
  );

  // Notify the customer.

  await notifyRecipients(
    [request.customerId],

    request,

    NOTIFICATION_TYPE.OPERATOR_ASSIGNED,

    "Collection operator changed",

    `A new operator has been assigned to your collection request ${request.requestNumber}.`,

    session,
  );
};

// =====================================
// Pickup Scheduled
// =====================================

const notifyPickupScheduled = async (
  request: IRequestNotificationSource,

  confirmedDate: string,

  confirmedTimeSlot: string,

  session: ClientSession,
): Promise<void> => {
  await notifyRecipients(
    [request.customerId],

    request,

    NOTIFICATION_TYPE.PICKUP_SCHEDULED,

    "Waste pickup scheduled",

    `Pickup for your collection request ${request.requestNumber} has been scheduled for ${confirmedDate} (${confirmedTimeSlot}).`,

    session,
  );
};

// =====================================
// Waste Collected
// =====================================

const notifyWasteCollected = async (
  request: IRequestNotificationSource,

  session: ClientSession,
): Promise<void> => {
  await notifyRecipients(
    [request.customerId],

    request,

    NOTIFICATION_TYPE.WASTE_COLLECTED,

    "Waste collected successfully",

    `Waste collection for request ${request.requestNumber} has been recorded. Your final collection fee will be confirmed shortly.`,

    session,
  );
};

// =====================================
// Payment Required
// =====================================

const notifyPaymentRequired = async (
  request: IRequestNotificationSource,

  session: ClientSession,
): Promise<void> => {
  await notifyRecipients(
    [request.customerId],

    request,

    NOTIFICATION_TYPE.PAYMENT_REQUIRED,

    "Collection payment required",

    `The final collection fee for request ${request.requestNumber} has been confirmed. Please complete your payment.`,

    session,
  );
};

// =====================================
// Request Cancelled
// =====================================

const notifyRequestCancelled = async (
  request: IRequestNotificationSource,

  adminIds: readonly string[],

  cancelledBy: string,

  session: ClientSession,
): Promise<void> => {
  // Notify affected participants,
  // excluding the user who cancelled
  // the collection request.

  const recipientIds = [
    request.customerId,

    request.operatorId,

    ...adminIds,
  ].filter((userId) => userId !== cancelledBy);

  await notifyRecipients(
    recipientIds,

    request,

    NOTIFICATION_TYPE.REQUEST_CANCELLED,

    "Collection request cancelled",

    `Collection request ${request.requestNumber} has been cancelled. Please review the request details for more information.`,

    session,
  );
};

// =====================================
// Recycling Completed
// =====================================

const notifyRecyclingCompleted = async (
  request: IRequestNotificationSource,

  session: ClientSession,
): Promise<void> => {
  await notifyRecipients(
    [request.customerId],

    request,

    NOTIFICATION_TYPE.RECYCLING_COMPLETED,

    "Waste recycling completed",

    `Waste recycling for your collection request ${request.requestNumber} has been completed successfully.`,

    session,
  );
};

// =====================================
// Collection Request Completed
// =====================================

const notifyRequestCompleted = async (
  request: IRequestNotificationSource,

  session: ClientSession,
): Promise<void> => {
  await notifyRecipients(
    [request.customerId],

    request,

    NOTIFICATION_TYPE.REQUEST_COMPLETED,

    "Collection request completed",

    `Your collection request ${request.requestNumber} has been completed successfully. Thank you for contributing to a cleaner environment with EcoLoop.`,

    session,
  );
};


// =====================================
// Export Notification Event Service
// =====================================

export const CollectionRequestNotificationService = {
  notifyNewRequest,

  notifyRequestApproved,

  notifyOperatorAssigned,

  notifyRequestRejected,

  notifyOperatorReassigned,

  notifyPickupScheduled,

  notifyWasteCollected,

  notifyPaymentRequired,

  notifyRequestCancelled,

  notifyRecyclingCompleted,

  notifyRequestCompleted,
};