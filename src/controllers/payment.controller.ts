import catchAsync from "../utils/catchAsync.js";

import sendResponse from "../utils/sendResponse.js";

import AppError from "../utils/AppError.js";

import {
  PaymentService,
} from "../services/payment.service.js";

import {
  PaymentValidation,
} from "../validations/payment.validation.js";

// =====================================
// CUSTOMER PAYMENT CONTROLLERS
// =====================================

// =====================================
// Customer: Initiate SSLCOMMERZ Payment
// =====================================

const initiatePayment =
  catchAsync(async (req, res) => {
    // =====================================
    // Verify Authenticated Customer
    // =====================================

    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    // =====================================
    // Validate Payment Initiation Payload
    // =====================================

    const payload =
      PaymentValidation
        .initiatePaymentSchema
        .parse(req.body);

    // =====================================
    // Initiate SSLCOMMERZ Payment
    // =====================================

    const result =
      await PaymentService.initiatePayment(
        req.user.userId,
        payload
      );

    // =====================================
    // Send Payment Initiation Response
    // =====================================

    return sendResponse(res, {
      statusCode: 201,

      success: true,

      message:
        "Payment initiated successfully",

      data: result,
    });
  });

// =====================================
// Export Payment Controller
// =====================================

export const PaymentController = {
  initiatePayment,
};