import { Types } from "mongoose";

import type {
  ClientSession,
} from "mongoose";

import Notification from "../models/Notification.js";

import type {
  INotification,
  ICreateNotificationInput,
  INotificationResponse,
  INotificationListResult,
  IUnreadNotificationCount,
  IMarkAllNotificationsResult,
} from "../interfaces/notification.interface.js";

import type {
  IPaginationMeta,
} from "../interfaces/response.interface.js";

import type {
  NotificationQuery,
} from "../validations/notification.validation.js";

import AppError from "../utils/AppError.js";

// =====================================
// Notification Query Filter
// =====================================

type NotificationQueryFilter = {
  userId: string;

  type?: INotification["type"];

  isRead?: boolean;
};

// =====================================
// Notification Response Source
// =====================================

type NotificationResponseSource =
  INotification & {
    _id: Types.ObjectId;
  };

// =====================================
// Convert Validated MongoDB ObjectId
// =====================================

const toObjectId = (
  value: string
): Types.ObjectId => {
  if (!/^[a-fA-F0-9]{24}$/.test(value)) {
    throw new AppError(
      400,
      "Invalid notification ID"
    );
  }

  return new Types.ObjectId(value);
};

// =====================================
// Map Notification API Response
// =====================================

const toNotificationResponse = (
  notification: NotificationResponseSource
): INotificationResponse => {
  return {
    _id:
      notification._id.toString(),

    type:
      notification.type,

    title:
      notification.title,

    message:
      notification.message,

    requestId:
      notification.requestId?.toString() ??
      null,

    link:
      notification.link,

    isRead:
      notification.isRead,

    readAt:
      notification.readAt,

    createdAt:
      notification.createdAt,

    updatedAt:
      notification.updatedAt,
  };
};

// =====================================
// Build Pagination Metadata
// =====================================

const buildPaginationMeta = (
  page: number,

  limit: number,

  total: number
): IPaginationMeta => {
  return {
    page,

    limit,

    total,

    totalPages:
      Math.ceil(total / limit),
  };
};

// =====================================
// Build Personal Notification Filter
// =====================================

const buildNotificationFilter = (
  userId: string,

  query: NotificationQuery
): NotificationQueryFilter => {
  // Notification ownership is mandatory.
  // Never accept recipient identity
  // from client query parameters.

  const filter: NotificationQueryFilter = {
    userId,
  };

  if (query.type) {
    filter.type =
      query.type;
  }

  if (query.isRead !== undefined) {
    filter.isRead =
      query.isRead;
  }

  return filter;
};

// =====================================
// INTERNAL NOTIFICATION CREATION
// =====================================

const createNotification = async (
  input: ICreateNotificationInput,

  session?: ClientSession
): Promise<INotificationResponse> => {
  const notification =
    new Notification({
      userId:
        input.userId,

      type:
        input.type,

      title:
        input.title,

      message:
        input.message,

      requestId:
        input.requestId ?? null,

      link:
        input.link ?? "",

      isRead: false,

      readAt: null,
    });

  if (session) {
    await notification.save({
      session,
    });
  } else {
    await notification.save();
  }

  return toNotificationResponse(
    notification
  );
};

// =====================================
// PERSONAL NOTIFICATION QUERY SERVICES
// =====================================

// =====================================
// Get Own Notifications
// =====================================

const getNotifications = async (
  userId: string,

  query: NotificationQuery
): Promise<INotificationListResult> => {
  const {
    page,

    limit,

    sortOrder,
  } = query;

  const filter =
    buildNotificationFilter(
      userId,
      query
    );

  const skip =
    (page - 1) * limit;

  const sortDirection: 1 | -1 =
    sortOrder === "asc" ? 1 : -1;

  // Retrieve notifications and total count.

  const [
    notifications,

    total,
  ] = await Promise.all([
    Notification
      .find(filter)
      .sort({
        createdAt: sortDirection,

        _id: sortDirection,
      })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),

    Notification
      .countDocuments(filter)
      .exec(),
  ]);

  const data =
    notifications.map(
      toNotificationResponse
    );

  const meta =
    buildPaginationMeta(
      page,
      limit,
      total
    );

  return {
    data,

    meta,
  };
};

// =====================================
// Get Own Unread Notification Count
// =====================================

const getUnreadCount = async (
  userId: string
): Promise<IUnreadNotificationCount> => {
  const unreadCount =
    await Notification
      .countDocuments({
        userId,

        isRead: false,
      })
      .exec();

  return {
    unreadCount,
  };
};

// =====================================
// Mark One Notification As Read
// =====================================

const markAsRead = async (
  userId: string,

  notificationId: string
): Promise<INotificationResponse> => {
  const objectId =
    toObjectId(notificationId);

  // Atomically update unread notifications.
  // Preserve the original readAt timestamp
  // when the notification is already read.

  const updatedNotification =
    await Notification
      .findOneAndUpdate(
        {
          _id: objectId,

          userId,

          isRead: false,
        },

        {
          $set: {
            isRead: true,

            readAt: new Date(),
          },
        },

        {
          returnDocument: "after",

          runValidators: true,
        }
      )
      .lean()
      .exec();

  if (updatedNotification) {
    return toNotificationResponse(
      updatedNotification
    );
  }

  // An already-read notification should
  // return successfully without modification.

  const existingNotification =
    await Notification
      .findOne({
        _id: objectId,

        userId,
      })
      .lean()
      .exec();

  if (!existingNotification) {
    throw new AppError(
      404,
      "Notification not found"
    );
  }

  return toNotificationResponse(
    existingNotification
  );
};

// =====================================
// Mark All Own Notifications As Read
// =====================================

const markAllAsRead = async (
  userId: string
): Promise<IMarkAllNotificationsResult> => {
  const result =
    await Notification
      .updateMany(
        {
          userId,

          isRead: false,
        },

        {
          $set: {
            isRead: true,

            readAt: new Date(),
          },
        },

        {
          runValidators: true,
        }
      )
      .exec();

  return {
    modifiedCount:
      result.modifiedCount,
  };
};

// =====================================
// Export Notification Service
// =====================================

export const NotificationService = {
  // Internal Notification Creation

  createNotification,

  // Personal Notification Queries

  getNotifications,

  getUnreadCount,

  // Notification Read Management

  markAsRead,

  markAllAsRead,
};