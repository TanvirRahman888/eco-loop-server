import type {
  Request,
  Response,
} from "express";

import {
  UserManagementService,
} from "../services/userManagement.service.js";

import {
  UserManagementValidation,
} from "../validations/userManagement.validation.js";

import AppError from "../utils/AppError.js";

import catchAsync from "../utils/catchAsync.js";

import sendResponse from "../utils/sendResponse.js";

// =====================================
// List Users
// =====================================

const listUsers = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication is required"
      );
    }

    const query =
      UserManagementValidation
        .listUsersQuerySchema
        .parse(req.query);

    const result =
      await UserManagementService.listUsers(
        req.user,

        query
      );

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message: "Users retrieved successfully",

      data: result,
    });
  }
);

// =====================================
// Get User Details
// =====================================

const getUserById = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication is required"
      );
    }

    const { id } =
      UserManagementValidation
        .userIdParamsSchema
        .parse(req.params);

    const result =
      await UserManagementService.getUserById(
        req.user,

        id
      );

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message: "User retrieved successfully",

      data: result,
    });
  }
);

// =====================================
// List Active Operators
// =====================================

const listActiveOperators = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication is required"
      );
    }

    const query =
      UserManagementValidation
        .listOperatorsQuerySchema
        .parse(req.query);

    const result =
      await UserManagementService
        .listActiveOperators(
          req.user,

          query
        );

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Active operators retrieved successfully",

      data: result,
    });
  }
);

// =====================================
// Create Operator
// =====================================

const createOperator = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication is required"
      );
    }

    const payload =
      UserManagementValidation
        .createOperatorSchema
        .parse(req.body);

    const result =
      await UserManagementService.createOperator(
        req.user,

        payload
      );

    sendResponse(res, {
      statusCode: 201,

      success: true,

      message: "Operator created successfully",

      data: result,
    });
  }
);

// =====================================
// Update Account Status
// =====================================

const updateAccountStatus = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication is required"
      );
    }

    const { id } =
      UserManagementValidation
        .userIdParamsSchema
        .parse(req.params);

    const payload =
      UserManagementValidation
        .updateAccountStatusSchema
        .parse(req.body);

    const result =
      await UserManagementService
        .updateAccountStatus(
          req.user,

          id,

          payload
        );

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message: result.changed
        ? "Account status updated successfully"
        : "Account status is already up to date",

      data: result,
    });
  }
);

// =====================================
// Export User Management Controller
// =====================================

export const UserManagementController = {
  listUsers,

  getUserById,

  listActiveOperators,

  createOperator,

  updateAccountStatus,
};