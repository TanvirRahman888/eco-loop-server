import AppError from "../utils/AppError.js";

import catchAsync from "../utils/catchAsync.js";

import sendResponse from "../utils/sendResponse.js";

import {
  RecyclingService,
} from "../services/recycling.service.js";

import {
  RecyclingValidation,
} from "../validations/recycling.validation.js";

// =====================================
// Operator: Process Waste Recycling
// =====================================

const processRecycling = catchAsync(
  async (req, res) => {
    // Verify authenticated user.

    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID.

    const requestId =
      RecyclingValidation
        .objectIdSchema
        .parse(req.params.id);

    // Validate recycling payload.

    const payload =
      RecyclingValidation
        .processRecyclingSchema
        .parse(req.body);

    // Process recycling.

    const result =
      await RecyclingService.processRecycling(
        requestId,

        payload,

        req.user
      );

    // Send successful response.

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Waste recycling processed successfully",

      data: result,
    });
  }
);

// =====================================
// Operator: Complete Collection Request
// =====================================

const completeCollectionRequest = catchAsync(
  async (req, res) => {
    // Verify authenticated user.

    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID.

    const requestId =
      RecyclingValidation
        .objectIdSchema
        .parse(req.params.id);

    // Validate completion payload.

    const payload =
      RecyclingValidation
        .completeCollectionRequestSchema
        .parse(req.body ?? {});

    // Complete collection request.

    const result =
      await RecyclingService
        .completeCollectionRequest(
          requestId,

          payload,

          req.user
        );

    // Send successful response.

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection request completed successfully",

      data: result,
    });
  }
);

// =====================================
// Export Recycling Controller
// =====================================

export const RecyclingController = {
  processRecycling,

  completeCollectionRequest,
};