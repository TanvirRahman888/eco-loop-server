import type { Types } from "mongoose";

import type {
  NotificationType,
} from "../constants/statuses.js";

import type {
  IPaginationMeta,
} from "./response.interface.js";

// =====================================
// Notification Database Interface
// =====================================

export interface INotification {
  userId: string;

  type: NotificationType;

  title: string;

  message: string;

  requestId: Types.ObjectId | null;

  link: string;

  isRead: boolean;

  readAt: Date | null;

  createdAt: Date;

  updatedAt: Date;
}

// =====================================
// Internal Notification Creation Input
// =====================================

export interface ICreateNotificationInput {
  userId: string;

  type: NotificationType;

  title: string;

  message: string;

  requestId?: Types.ObjectId | null;

  link?: string;
}

// =====================================
// Notification API Response
// =====================================

export interface INotificationResponse {
  _id: string;

  type: NotificationType;

  title: string;

  message: string;

  requestId: string | null;

  link: string;

  isRead: boolean;

  readAt: Date | null;

  createdAt: Date;

  updatedAt: Date;
}

// =====================================
// Paginated Notification Response
// =====================================

export interface INotificationListResult {
  data: INotificationResponse[];

  meta: IPaginationMeta;
}

// =====================================
// Unread Notification Count
// =====================================

export interface IUnreadNotificationCount {
  unreadCount: number;
}

// =====================================
// Mark All Notifications Result
// =====================================

export interface IMarkAllNotificationsResult {
  modifiedCount: number;
}