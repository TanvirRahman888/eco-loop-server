
import catchAsync from "../utils/catchAsync.js";
import sendResponse from "../utils/sendResponse.js";
import AppError from "../utils/AppError.js";

import {
  ServiceAreaService,
} from "../services/serviceArea.service.js";

import {
  ServiceAreaValidation,
} from "../validations/serviceArea.validation.js";

// =====================================
// Admin: Create Service Area
// =====================================

const createServiceArea = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    const payload =
      ServiceAreaValidation
        .createServiceAreaSchema
        .parse(req.body);

    const result =
      await ServiceAreaService.createServiceArea(
        payload,
        req.user.userId
      );

    return sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Service area created successfully",
      data: result,
    });
  }
);

// =====================================
// Public: Get All Active Service Areas
// =====================================

const getPublicServiceAreas = catchAsync(
  async (req, res) => {
    const query =
      ServiceAreaValidation
        .publicServiceAreaQuerySchema
        .parse(req.query);

    const result =
      await ServiceAreaService
        .getPublicServiceAreas(query);

    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Service areas retrieved successfully",
      meta: result.meta,
      data: result.data,
    });
  }
);

// =====================================
// Public: Get Active Service Area By ID
// =====================================

const getPublicServiceAreaById = catchAsync(
  async (req, res) => {
    const { id } =
      ServiceAreaValidation
        .serviceAreaIdSchema
        .parse(req.params);

    const result =
      await ServiceAreaService
        .getPublicServiceAreaById(id);

    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Service area retrieved successfully",
      data: result,
    });
  }
);

// =====================================
// Admin: Get All Service Areas
// =====================================

const getAllServiceAreas = catchAsync(
  async (req, res) => {
    const query =
      ServiceAreaValidation
        .adminServiceAreaQuerySchema
        .parse(req.query);

    const result =
      await ServiceAreaService
        .getAllServiceAreas(query);

    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Service areas retrieved successfully",
      meta: result.meta,
      data: result.data,
    });
  }
);

// =====================================
// Admin: Get Service Area By ID
// =====================================

const getServiceAreaById = catchAsync(
  async (req, res) => {
    const { id } =
      ServiceAreaValidation
        .serviceAreaIdSchema
        .parse(req.params);

    const result =
      await ServiceAreaService
        .getServiceAreaById(id);

    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Service area retrieved successfully",
      data: result,
    });
  }
);

// =====================================
// Admin: Update Service Area
// =====================================

const updateServiceArea = catchAsync(
  async (req, res) => {
    const { id } =
      ServiceAreaValidation
        .serviceAreaIdSchema
        .parse(req.params);

    const payload =
      ServiceAreaValidation
        .updateServiceAreaSchema
        .parse(req.body);

    const result =
      await ServiceAreaService
        .updateServiceArea(id, payload);

    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Service area updated successfully",
      data: result,
    });
  }
);

// =====================================
// Admin: Delete or Deactivate Service Area
// =====================================

const deleteServiceArea = catchAsync(
  async (req, res) => {
    const { id } =
      ServiceAreaValidation
        .serviceAreaIdSchema
        .parse(req.params);

    const result =
      await ServiceAreaService
        .deleteServiceArea(id);

    const message =
      result.action === "deactivated"
        ? "Service area is referenced by existing collection requests and has been deactivated"
        : "Service area deleted successfully";

    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message,
      data: {
        action: result.action,
        serviceArea: result.data,
      },
    });
  }
);

// =====================================
// Export Service Area Controller
// =====================================

export const ServiceAreaController = {
  createServiceArea,
  getPublicServiceAreas,
  getPublicServiceAreaById,
  getAllServiceAreas,
  getServiceAreaById,
  updateServiceArea,
  deleteServiceArea,
};
