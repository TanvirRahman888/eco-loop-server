import catchAsync from "../utils/catchAsync.js";
import sendResponse from "../utils/sendResponse.js";
import AppError from "../utils/AppError.js";

import {
  RecyclingCenterService,
} from "../services/recyclingCenter.service.js";

import {
  RecyclingCenterValidation,
} from "../validations/recyclingCenter.validation.js";

// =====================================
// Admin: Create Recycling Center
// =====================================

const createRecyclingCenter = catchAsync(
  async (req, res) => {
    // Verify authenticated user
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate request body
    const payload =
      RecyclingCenterValidation
        .createRecyclingCenterSchema
        .parse(req.body);

    // Create recycling center
    const result =
      await RecyclingCenterService
        .createRecyclingCenter(
          payload,
          req.user.userId
        );

    // Send response
    return sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Recycling center created successfully",
      data: result,
    });
  }
);

// =====================================
// Admin and Operator: Get Active Centers
// =====================================

const getActiveRecyclingCenters = catchAsync(
  async (req, res) => {
    // Validate query parameters
    const query =
      RecyclingCenterValidation
        .activeRecyclingCenterQuerySchema
        .parse(req.query);

    // Retrieve active recycling centers
    const result =
      await RecyclingCenterService
        .getActiveRecyclingCenters(query);

    // Send response with pagination
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Active recycling centers retrieved successfully",
      meta: result.meta,
      data: result.data,
    });
  }
);

// =====================================
// Admin and Operator: Get Active Center By ID
// =====================================

const getActiveRecyclingCenterById = catchAsync(
  async (req, res) => {
    // Validate recycling center ID
    const { id } =
      RecyclingCenterValidation
        .recyclingCenterIdSchema
        .parse(req.params);

    // Retrieve active recycling center
    const result =
      await RecyclingCenterService
        .getActiveRecyclingCenterById(id);

    // Send response
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Recycling center retrieved successfully",
      data: result,
    });
  }
);

// =====================================
// Admin: Get All Recycling Centers
// =====================================

const getAllRecyclingCenters = catchAsync(
  async (req, res) => {
    // Validate query parameters
    const query =
      RecyclingCenterValidation
        .adminRecyclingCenterQuerySchema
        .parse(req.query);

    // Retrieve all matching recycling centers
    const result =
      await RecyclingCenterService
        .getAllRecyclingCenters(query);

    // Send response with pagination
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Recycling centers retrieved successfully",
      meta: result.meta,
      data: result.data,
    });
  }
);

// =====================================
// Admin: Get Recycling Center By ID
// =====================================

const getRecyclingCenterById = catchAsync(
  async (req, res) => {
    // Validate recycling center ID
    const { id } =
      RecyclingCenterValidation
        .recyclingCenterIdSchema
        .parse(req.params);

    // Retrieve recycling center
    const result =
      await RecyclingCenterService
        .getRecyclingCenterById(id);

    // Send response
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Recycling center retrieved successfully",
      data: result,
    });
  }
);

// =====================================
// Admin: Update Recycling Center
// =====================================

const updateRecyclingCenter = catchAsync(
  async (req, res) => {
    // Validate recycling center ID
    const { id } =
      RecyclingCenterValidation
        .recyclingCenterIdSchema
        .parse(req.params);

    // Validate update payload
    const payload =
      RecyclingCenterValidation
        .updateRecyclingCenterSchema
        .parse(req.body);

    // Update recycling center
    const result =
      await RecyclingCenterService
        .updateRecyclingCenter(id, payload);

    // Send response
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Recycling center updated successfully",
      data: result,
    });
  }
);

// =====================================
// Admin: Delete or Deactivate Center
// =====================================

const deleteRecyclingCenter = catchAsync(
  async (req, res) => {
    // Validate recycling center ID
    const { id } =
      RecyclingCenterValidation
        .recyclingCenterIdSchema
        .parse(req.params);

    // Delete or deactivate recycling center
    const result =
      await RecyclingCenterService
        .deleteRecyclingCenter(id);

    // Send response
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: result.message,
      data: {
        action: result.action,
        recyclingCenter: result.data,
      },
    });
  }
);

// =====================================
// Export Recycling Center Controller
// =====================================

export const RecyclingCenterController = {
  createRecyclingCenter,
  getActiveRecyclingCenters,
  getActiveRecyclingCenterById,
  getAllRecyclingCenters,
  getRecyclingCenterById,
  updateRecyclingCenter,
  deleteRecyclingCenter,
};