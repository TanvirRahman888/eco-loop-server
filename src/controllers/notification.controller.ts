import {
  NotificationService,
} from "../services/notification.service.js";

import {
  NotificationValidation,
} from "../validations/notification.validation.js";

import catchAsync from "../utils/catchAsync.js";

import sendResponse from "../utils/sendResponse.js";

import AppError from "../utils/AppError.js";

// =====================================
// Get Own Notifications
// =====================================

const getNotifications = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate query parameters.

    const query =
      NotificationValidation
        .notificationQuerySchema
        .parse(req.query);

    // Retrieve authenticated user's
    // notifications.

    const result =
      await NotificationService
        .getNotifications(
          req.user.userId,
          query
        );

    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Notifications retrieved successfully",

      data: result.data,

      meta: result.meta,
    });
  }
);

// =====================================
// Get Own Unread Notification Count
// =====================================

const getUnreadCount = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    const result =
      await NotificationService
        .getUnreadCount(
          req.user.userId
        );

    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Unread notification count retrieved successfully",

      data: result,
    });
  }
);

// =====================================
// Mark One Notification As Read
// =====================================

const markAsRead = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate notification ID.

    const notificationId =
      NotificationValidation
        .notificationIdSchema
        .parse(req.params.id);

    // Update owned notification only.

    const result =
      await NotificationService
        .markAsRead(
          req.user.userId,
          notificationId
        );

    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Notification marked as read successfully",

      data: result,
    });
  }
);

// =====================================
// Mark All Own Notifications As Read
// =====================================

const markAllAsRead = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    const result =
      await NotificationService
        .markAllAsRead(
          req.user.userId
        );

    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "All notifications marked as read successfully",

      data: result,
    });
  }
);

// =====================================
// Export Notification Controller
// =====================================

export const NotificationController = {
  getNotifications,

  getUnreadCount,

  markAsRead,

  markAllAsRead,
};