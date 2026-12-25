
import type {
  RequestHandler,
} from "express";

import AppError from "../utils/AppError.js";

// =====================================
// Get Current Authenticated User
// =====================================

const getMe: RequestHandler = (
  req,
  res,
  next
): void => {
  if (!req.user) {
    next(
      new AppError(
        401,
        "Authentication is required"
      )
    );

    return;
  }

  const {
    userId,
    email,
    name,
    role,
    accountStatus,
  } = req.user;

  res.setHeader(
    "Cache-Control",
    "private, no-store, max-age=0"
  );

  res.setHeader(
    "Pragma",
    "no-cache"
  );

  res.status(200).json({
    success: true,

    message:
      "User profile retrieved successfully",

    data: {
      userId,

      email,

      name,

      role,

      accountStatus,
    },
  });
};

// =====================================
// Customer Access Test
// =====================================

const customerTest: RequestHandler = (
  req,
  res
): void => {
  res.status(200).json({
    success: true,

    message: "Customer access granted",

    data: {
      role: req.user?.role,
    },
  });
};

// =====================================
// Operator Access Test
// =====================================

const operatorTest: RequestHandler = (
  req,
  res
): void => {
  res.status(200).json({
    success: true,

    message: "Operator access granted",

    data: {
      role: req.user?.role,
    },
  });
};

// =====================================
// Admin Access Test
// =====================================

const adminTest: RequestHandler = (
  req,
  res
): void => {
  res.status(200).json({
    success: true,

    message: "Admin access granted",

    data: {
      role: req.user?.role,
    },
  });
};

// =====================================
// Management Access Test
// =====================================

const managementTest: RequestHandler = (
  req,
  res
): void => {
  res.status(200).json({
    success: true,

    message: "Management access granted",

    data: {
      role: req.user?.role,
    },
  });
};

// =====================================
// Export User Controller
// =====================================

export const UserController = {
  getMe,

  customerTest,

  operatorTest,

  adminTest,

  managementTest,
};
