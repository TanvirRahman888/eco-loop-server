
import { WasteCategoryService } from "../services/wasteCategory.service.js";

import { WasteCategoryValidation } from "../validations/wasteCategory.validation.js";

import catchAsync from "../utils/catchAsync.js";
import sendResponse from "../utils/sendResponse.js";
import AppError from "../utils/AppError.js";

// =====================================
// Create Waste Category (Admin)
// =====================================

const createWasteCategory = catchAsync(
  async (req, res) => {
    // Verify authenticated user
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication is required"
      );
    }

    // Validate request body
    const payload =
      WasteCategoryValidation
        .createWasteCategorySchema
        .parse(req.body);

    // Create waste category
    const result =
      await WasteCategoryService.createWasteCategory(
        payload,
        req.user.userId
      );

    // Send response
    return sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Waste category created successfully",
      data: result,
    });
  }
);

// =====================================
// Get Public Waste Categories
// =====================================

const getPublicWasteCategories = catchAsync(
  async (req, res) => {
    // Validate query parameters
    const query =
      WasteCategoryValidation
        .publicCategoryQuerySchema
        .parse(req.query);

    // Retrieve active waste categories
    const result =
      await WasteCategoryService.getPublicWasteCategories(
        query
      );

    // Send response with pagination
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Waste categories retrieved successfully",
      meta: result.meta,
      data: result.data,
    });
  }
);

// =====================================
// Get Public Waste Category By ID
// =====================================

const getPublicWasteCategoryById = catchAsync(
  async (req, res) => {
    // Validate category ID
    const { id } =
      WasteCategoryValidation
        .wasteCategoryIdSchema
        .parse(req.params);

    // Retrieve active category
    const result =
      await WasteCategoryService.getPublicWasteCategoryById(
        id
      );

    // Send response
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Waste category retrieved successfully",
      data: result,
    });
  }
);

// =====================================
// Get All Waste Categories (Admin)
// =====================================

const getAllWasteCategories = catchAsync(
  async (req, res) => {
    // Validate query parameters
    const query =
      WasteCategoryValidation
        .adminCategoryQuerySchema
        .parse(req.query);

    // Retrieve all matching categories
    const result =
      await WasteCategoryService.getAllWasteCategories(
        query
      );

    // Send response with pagination
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Waste categories retrieved successfully",
      meta: result.meta,
      data: result.data,
    });
  }
);

// =====================================
// Get Waste Category By ID (Admin)
// =====================================

const getWasteCategoryById = catchAsync(
  async (req, res) => {
    // Validate category ID
    const { id } =
      WasteCategoryValidation
        .wasteCategoryIdSchema
        .parse(req.params);

    // Retrieve category
    const result =
      await WasteCategoryService.getWasteCategoryById(
        id
      );

    // Send response
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Waste category retrieved successfully",
      data: result,
    });
  }
);

// =====================================
// Update Waste Category (Admin)
// =====================================

const updateWasteCategory = catchAsync(
  async (req, res) => {
    // Validate category ID
    const { id } =
      WasteCategoryValidation
        .wasteCategoryIdSchema
        .parse(req.params);

    // Validate update payload
    const payload =
      WasteCategoryValidation
        .updateWasteCategorySchema
        .parse(req.body);

    // Update category
    const result =
      await WasteCategoryService.updateWasteCategory(
        id,
        payload
      );

    // Send response
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Waste category updated successfully",
      data: result,
    });
  }
);

// =====================================
// Delete or Deactivate Waste Category
// =====================================

const deleteWasteCategory = catchAsync(
  async (req, res) => {
    // Validate category ID
    const { id } =
      WasteCategoryValidation
        .wasteCategoryIdSchema
        .parse(req.params);

    // Delete or deactivate category
    const result =
      await WasteCategoryService.deleteWasteCategory(
        id
      );

    // Send response
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: result.message,

      data: {
        action: result.action,
        category: result.data,
      },
    });
  }
);

// =====================================
// Export Waste Category Controller
// =====================================

export const WasteCategoryController = {
  createWasteCategory,
  getPublicWasteCategories,
  getPublicWasteCategoryById,
  getAllWasteCategories,
  getWasteCategoryById,
  updateWasteCategory,
  deleteWasteCategory,
};
