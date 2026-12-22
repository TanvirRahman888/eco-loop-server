
import catchAsync from "../utils/catchAsync.js";

import sendResponse from "../utils/sendResponse.js";

import AppError from "../utils/AppError.js";

import {
  CollectionRequestService,
} from "../services/collectionRequest.service.js";

import {
  CollectionRequestValidation,
} from "../validations/collectionRequest.validation.js";

// =====================================
// CUSTOMER CONTROLLERS
// =====================================

// =====================================
// Customer: Create Collection Request
// =====================================

const createCollectionRequest = catchAsync(
  async (req, res) => {
    // Verify authenticated customer
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate request body
    const payload =
      CollectionRequestValidation
        .createCollectionRequestSchema
        .parse(req.body);

    // Create collection request
    const result =
      await CollectionRequestService
        .createCollectionRequest(
          payload,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 201,

      success: true,

      message:
        "Collection request created successfully",

      data: result,
    });
  }
);

// =====================================
// Customer: Get Own Collection Requests
// =====================================

const getCustomerCollectionRequests =
  catchAsync(async (req, res) => {
    // Verify authenticated customer
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate query parameters
    const query =
      CollectionRequestValidation
        .customerCollectionRequestQuerySchema
        .parse(req.query);

    // Retrieve customer's own requests
    const result =
      await CollectionRequestService
        .getCustomerCollectionRequests(
          query,
          req.user
        );

    // Send paginated response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection requests retrieved successfully",

      meta: result.meta,

      data: result.data,
    });
  });

// =====================================
// Customer: Get Own Request By ID
// =====================================

const getCustomerCollectionRequestById =
  catchAsync(async (req, res) => {
    // Verify authenticated customer
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Retrieve customer's own request
    const result =
      await CollectionRequestService
        .getCustomerCollectionRequestById(
          id,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection request retrieved successfully",

      data: result,
    });
  });

// =====================================
// Customer: Cancel Own Request
// =====================================

const cancelCustomerCollectionRequest =
  catchAsync(async (req, res) => {
    // Verify authenticated customer
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Validate cancellation payload
    const payload =
      CollectionRequestValidation
        .cancelCollectionRequestSchema
        .parse(req.body);

    // Cancel customer's own request
    const result =
      await CollectionRequestService
        .cancelCustomerCollectionRequest(
          id,
          payload,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection request cancelled successfully",

      data: result,
    });
  });

// =====================================
// ADMINISTRATOR CONTROLLERS
// =====================================

// =====================================
// Admin: Get All Collection Requests
// =====================================

const getAllCollectionRequests =
  catchAsync(async (req, res) => {
    // Verify authenticated administrator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate administrator query
    const query =
      CollectionRequestValidation
        .adminCollectionRequestQuerySchema
        .parse(req.query);

    // Retrieve all matching requests
    const result =
      await CollectionRequestService
        .getAllCollectionRequests(
          query,
          req.user
        );

    // Send paginated response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection requests retrieved successfully",

      meta: result.meta,

      data: result.data,
    });
  });

// =====================================
// Admin: Get Collection Request By ID
// =====================================

const getCollectionRequestById =
  catchAsync(async (req, res) => {
    // Verify authenticated administrator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Retrieve collection request
    const result =
      await CollectionRequestService
        .getCollectionRequestById(
          id,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection request retrieved successfully",

      data: result,
    });
  });

// =====================================
// Admin: Approve Collection Request
// =====================================

const approveCollectionRequest =
  catchAsync(async (req, res) => {
    // Verify authenticated administrator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Validate approval payload
    const payload =
      CollectionRequestValidation
        .approveCollectionRequestSchema
        .parse(req.body);

    // Approve and assign operator
    const result =
      await CollectionRequestService
        .approveCollectionRequest(
          id,
          payload,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection request approved and operator assigned successfully",

      data: result,
    });
  });

// =====================================
// Admin: Reject Collection Request
// =====================================

const rejectCollectionRequest =
  catchAsync(async (req, res) => {
    // Verify authenticated administrator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Validate rejection payload
    const payload =
      CollectionRequestValidation
        .rejectCollectionRequestSchema
        .parse(req.body);

    // Reject collection request
    const result =
      await CollectionRequestService
        .rejectCollectionRequest(
          id,
          payload,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection request rejected successfully",

      data: result,
    });
  });

// =====================================
// Admin: Reassign Collection Operator
// =====================================

const reassignCollectionRequestOperator =
  catchAsync(async (req, res) => {
    // Verify authenticated administrator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Validate reassignment payload
    const payload =
      CollectionRequestValidation
        .reassignOperatorSchema
        .parse(req.body);

    // Reassign collection operator
    const result =
      await CollectionRequestService
        .reassignCollectionRequestOperator(
          id,
          payload,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection operator reassigned successfully",

      data: result,
    });
  });

// =====================================
// Admin: Cancel Collection Request
// =====================================

const cancelAdminCollectionRequest =
  catchAsync(async (req, res) => {
    // Verify authenticated administrator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Validate cancellation payload
    const payload =
      CollectionRequestValidation
        .cancelCollectionRequestSchema
        .parse(req.body);

    // Cancel collection request
    const result =
      await CollectionRequestService
        .cancelAdminCollectionRequest(
          id,
          payload,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection request cancelled successfully",

      data: result,
    });
  });

// =====================================
// OPERATOR CONTROLLERS
// =====================================

// =====================================
// Operator: Get Assigned Requests
// =====================================

const getOperatorCollectionRequests =
  catchAsync(async (req, res) => {
    // Verify authenticated operator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate operator query
    const query =
      CollectionRequestValidation
        .operatorCollectionRequestQuerySchema
        .parse(req.query);

    // Retrieve assigned requests
    const result =
      await CollectionRequestService
        .getOperatorCollectionRequests(
          query,
          req.user
        );

    // Send paginated response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Assigned collection requests retrieved successfully",

      meta: result.meta,

      data: result.data,
    });
  });

// =====================================
// Operator: Get Assigned Request By ID
// =====================================

const getOperatorCollectionRequestById =
  catchAsync(async (req, res) => {
    // Verify authenticated operator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Retrieve assigned request
    const result =
      await CollectionRequestService
        .getOperatorCollectionRequestById(
          id,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Assigned collection request retrieved successfully",

      data: result,
    });
  });

// =====================================
// Operator: Schedule Collection Request
// =====================================

const scheduleCollectionRequest =
  catchAsync(async (req, res) => {
    // Verify authenticated operator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Validate scheduling payload
    const payload =
      CollectionRequestValidation
        .scheduleCollectionRequestSchema
        .parse(req.body);

    // Confirm pickup schedule
    const result =
      await CollectionRequestService
        .scheduleCollectionRequest(
          id,
          payload,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Collection request scheduled successfully",

      data: result,
    });
  });

// =====================================
// Operator: Record Actual Waste Collection
// =====================================

const collectWaste =
  catchAsync(async (req, res) => {
    // Verify authenticated operator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Validate actual collection payload
    const payload =
      CollectionRequestValidation
        .collectWasteSchema
        .parse(req.body);

    // Record actual weights and calculate fees
    const result =
      await CollectionRequestService
        .collectWaste(
          id,
          payload,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Waste collection recorded and final fees calculated successfully",

      data: result,
    });
  });

// =====================================
// Operator: Confirm Final Collection Fee
// =====================================

const confirmFinalFee =
  catchAsync(async (req, res) => {
    // Verify authenticated operator
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // Validate collection request ID
    const { id } =
      CollectionRequestValidation
        .collectionRequestIdSchema
        .parse(req.params);

    // Validate empty confirmation payload
    const payload =
      CollectionRequestValidation
        .confirmFinalFeeSchema
        .parse(
          req.body === undefined
            ? {}
            : req.body
        );

    // Confirm final collection fee
    const result =
      await CollectionRequestService
        .confirmFinalFee(
          id,
          payload,
          req.user
        );

    // Send response
    return sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "Final collection fee confirmed successfully. Awaiting customer payment.",

      data: result,
    });
  });

// =====================================
// Export Collection Request Controller
// =====================================

export const CollectionRequestController = {
  // Customer controllers
  createCollectionRequest,

  getCustomerCollectionRequests,

  getCustomerCollectionRequestById,

  cancelCustomerCollectionRequest,

  // Administrator controllers
  getAllCollectionRequests,

  getCollectionRequestById,

  approveCollectionRequest,

  rejectCollectionRequest,

  reassignCollectionRequestOperator,

  cancelAdminCollectionRequest,

  // Operator controllers
  getOperatorCollectionRequests,

  getOperatorCollectionRequestById,

  scheduleCollectionRequest,

  collectWaste,

  confirmFinalFee,
};
