import { Router } from "express";

import {
  NotificationController,
} from "../controllers/notification.controller.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import requireAuth from "../middlewares/requireAuth.js";

import authorizeRoles from "../middlewares/authorizeRoles.js";

// =====================================
// Notification Router
// =====================================

const router = Router();

// =====================================
// Notification Authentication
// and Authorization
// =====================================

router.use(
  requireAuth,

  authorizeRoles(
    USER_ROLES.CUSTOMER,

    USER_ROLES.OPERATOR,

    USER_ROLES.ADMIN
  )
);

// =====================================
// Get Own Notifications
// =====================================

router.get(
  "/",

  NotificationController
    .getNotifications
);

// =====================================
// Get Own Unread Notification Count
// =====================================

router.get(
  "/unread-count",

  NotificationController
    .getUnreadCount
);

// =====================================
// Mark All Own Notifications As Read
// =====================================

router.patch(
  "/read-all",

  NotificationController
    .markAllAsRead
);

// =====================================
// Mark One Notification As Read
// =====================================

router.patch(
  "/:id/read",

  NotificationController
    .markAsRead
);

// =====================================
// Export Notification Router
// =====================================

export default router;