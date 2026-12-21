import type { Types } from "mongoose";

import type {
  NotificationType,
} from "../constants/statuses.js";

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