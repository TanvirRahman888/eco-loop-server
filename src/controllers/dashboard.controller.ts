import AppError from "../utils/AppError.js";

import catchAsync from "../utils/catchAsync.js";

import sendResponse from "../utils/sendResponse.js";

import {
  DashboardService,
} from "../services/dashboard.service.js";

import {
  DashboardValidation,
} from "../validations/dashboard.validation.js";

// =====================================
// Get Administrator Dashboard
// =====================================

const getAdminDashboard = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    const query =
      DashboardValidation
        .dashboardQuerySchema
        .parse(req.query);

    const result =
      await DashboardService
        .getAdminDashboard(
          req.user,

          query
        );

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Administrator dashboard retrieved successfully",

      data: result,
    });
  }
);

// =====================================
// Get Operator Dashboard
// =====================================

const getOperatorDashboard = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    const query =
      DashboardValidation
        .dashboardQuerySchema
        .parse(req.query);

    const result =
      await DashboardService
        .getOperatorDashboard(
          req.user,

          query
        );

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Operator dashboard retrieved successfully",

      data: result,
    });
  }
);

// =====================================
// Get Customer Dashboard
// =====================================

const getCustomerDashboard = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    const query =
      DashboardValidation
        .dashboardQuerySchema
        .parse(req.query);

    const result =
      await DashboardService
        .getCustomerDashboard(
          req.user,

          query
        );

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Customer dashboard retrieved successfully",

      data: result,
    });
  }
);

// =====================================
// Export Dashboard Controller
// =====================================

export const DashboardController = {
  getAdminDashboard,

  getOperatorDashboard,

  getCustomerDashboard,
};