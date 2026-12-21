import { Schema, model } from "mongoose";

import {
  NOTIFICATION_TYPE_VALUES,
} from "../constants/statuses.js";

import type {
  INotification,
} from "../interfaces/notification.interface.js";

const notificationSchema =
  new Schema<INotification>(
    {
      userId: {
        type: String,
        required: [true, "Recipient ID is required"],
      },

      type: {
        type: String,
        enum: NOTIFICATION_TYPE_VALUES,
        required: [true, "Notification type is required"],
      },

      title: {
        type: String,
        required: [true, "Notification title is required"],
        trim: true,
        maxlength: 150,
      },

      message: {
        type: String,
        required: [true, "Notification message is required"],
        trim: true,
        maxlength: 1000,
      },

      requestId: {
        type: Schema.Types.ObjectId,
        ref: "CollectionRequest",
        default: null,
      },

      link: {
        type: String,
        trim: true,
        maxlength: 500,
        default: "",
      },

      isRead: {
        type: Boolean,
        default: false,
      },

      readAt: {
        type: Date,
        default: null,
      },
    },

    {
      timestamps: true,
      collection: "notifications",
      versionKey: false,
    }
  );

// Optimize notification history
notificationSchema.index({
  userId: 1,
  createdAt: -1,
});

// Optimize unread notification queries
notificationSchema.index({
  userId: 1,
  isRead: 1,
  createdAt: -1,
});

const Notification = model<INotification>(
  "Notification",
  notificationSchema
);

export default Notification;