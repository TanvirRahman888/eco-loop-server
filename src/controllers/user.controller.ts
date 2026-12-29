
import type {
  RequestHandler,
} from "express";

import AppError from "../utils/AppError.js";

import catchAsync from "../utils/catchAsync.js";

import {
  UserLookupService,
} from "../services/userLookup.service.js";

// =====================================
// Get Current Authenticated User
// =====================================

const getMe = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication is required",
      );
    }

    const profile =
      await UserLookupService.findUserById(
        req.user.userId,
      );

    if (!profile) {
      throw new AppError(
        404,
        "User profile not found",
      );
    }

    res.setHeader(
      "Cache-Control",
      "private, no-store, max-age=0",
    );

    res.setHeader(
      "Pragma",
      "no-cache",
    );

    res.status(200).json({
      success: true,

      message:
        "User profile retrieved successfully",

      data: {
        userId: req.user.userId,

        email: profile.email,

        name: profile.name,

        image: profile.image,

        phone: profile.phone,

        role: req.user.role,

        accountStatus:
          req.user.accountStatus,
      },
    });
  },
);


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
