import type { Response } from "express";

import config from "../config/env.js";

import catchAsync from "../utils/catchAsync.js";

import sendResponse from "../utils/sendResponse.js";

import AppError from "../utils/AppError.js";

import { PAYMENT_ATTEMPT_STATUS } from "../constants/payment.js";

import { PaymentService } from "../services/payment.service.js";

import { PaymentCallbackService } from "../services/paymentCallback.service.js";

import { PaymentValidation } from "../validations/payment.validation.js";

import { SSLCommerzValidation } from "../validations/sslcommerz.validation.js";

import type { IPaymentCallbackResult } from "../interfaces/paymentVerification.interface.js";

import { PaymentQueryService } from "../services/paymentQuery.service.js";

// =====================================
// Browser Payment Result Status
// =====================================

type BrowserPaymentResult = "success" | "failed" | "pending" | "error";

// =====================================
// Frontend Payment Result Path
// =====================================

const PAYMENT_RESULT_PATH = "/payment/result";

// =====================================
// Build Frontend Payment Result URL
// =====================================

const buildPaymentResultUrl = (status: BrowserPaymentResult): string => {
  let clientUrl: URL;

  try {
    clientUrl = new URL(config.clientUrl);
  } catch {
    throw new AppError(500, "Invalid frontend URL configuration");
  }

  if (
    (clientUrl.protocol !== "http:" && clientUrl.protocol !== "https:") ||
    clientUrl.username ||
    clientUrl.password ||
    clientUrl.search ||
    clientUrl.hash
  ) {
    throw new AppError(500, "Invalid frontend URL configuration");
  }

  const resultUrl = new URL(PAYMENT_RESULT_PATH, clientUrl.origin);

  resultUrl.searchParams.set("status", status);

  return resultUrl.toString();
};

// =====================================
// Resolve Browser Payment Result
// =====================================

const resolveBrowserPaymentResult = (
  result: IPaymentCallbackResult,
): BrowserPaymentResult => {
  if (result.status === PAYMENT_ATTEMPT_STATUS.PAID && result.isVerified) {
    return "success";
  }

  if (result.status === PAYMENT_ATTEMPT_STATUS.FAILED && !result.isVerified) {
    return "failed";
  }

  if (result.status === PAYMENT_ATTEMPT_STATUS.PENDING && !result.isVerified) {
    return "pending";
  }

  return "error";
};

// =====================================
// Redirect Browser to Payment Result
// =====================================

const redirectToPaymentResult = (
  res: Response,

  status: BrowserPaymentResult,
): void => {
  const redirectUrl = buildPaymentResultUrl(status);

  res.setHeader("Cache-Control", "no-store");

  res.setHeader("Referrer-Policy", "no-referrer");

  res.redirect(303, redirectUrl);
};

// =====================================
// Safe Callback Error Logging
// =====================================

const logBrowserCallbackError = (
  source: "SUCCESS" | "FAIL" | "CANCEL",

  error: unknown,
): void => {
  const statusCode = error instanceof AppError ? error.statusCode : undefined;

  // Do not log raw callback payloads,
  // gateway responses, validation IDs,
  // session keys or credentials.

  console.warn("[Payment Callback] Unable to confirm payment", {
    source,

    statusCode: statusCode ?? "UNKNOWN",
  });
};

// =====================================
// CUSTOMER PAYMENT CONTROLLERS
// =====================================

// =====================================
// Customer: Initiate SSLCOMMERZ Payment
// =====================================

const initiatePayment = catchAsync(async (req, res) => {
  if (!req.user) {
    throw new AppError(401, "Authentication required");
  }

  const payload = PaymentValidation.initiatePaymentSchema.parse(req.body);

  const result = await PaymentService.initiatePayment(req.user.userId, payload);

  return sendResponse(res, {
    statusCode: 201,

    success: true,

    message: "Payment initiated successfully",

    data: result,
  });
});

// =====================================
// GATEWAY CALLBACK CONTROLLERS
// =====================================

// =====================================
// SSLCOMMERZ Success Callback
// =====================================

const handleSuccess = catchAsync(async (req, res) => {
  let browserResult: BrowserPaymentResult;

  try {
    const payload = SSLCommerzValidation.successCallbackSchema.parse(req.body);

    const result = await PaymentCallbackService.handleSuccess(payload);

    browserResult = resolveBrowserPaymentResult(result);
  } catch (error) {
    logBrowserCallbackError("SUCCESS", error);

    browserResult = "error";
  }

  return redirectToPaymentResult(res, browserResult);
});

// =====================================
// SSLCOMMERZ Failure Callback
// =====================================

const handleFailure = catchAsync(async (req, res) => {
  let browserResult: BrowserPaymentResult;

  try {
    const payload = SSLCommerzValidation.failCallbackSchema.parse(req.body);

    const result = await PaymentCallbackService.handleFailure(payload);

    browserResult = resolveBrowserPaymentResult(result);
  } catch (error) {
    logBrowserCallbackError("FAIL", error);

    browserResult = "error";
  }

  return redirectToPaymentResult(res, browserResult);
});

// =====================================
// SSLCOMMERZ Cancellation Callback
// =====================================

const handleCancellation = catchAsync(async (req, res) => {
  let browserResult: BrowserPaymentResult;

  try {
    const payload = SSLCommerzValidation.cancelCallbackSchema.parse(req.body);

    const result = await PaymentCallbackService.handleCancellation(payload);

    browserResult = resolveBrowserPaymentResult(result);
  } catch (error) {
    logBrowserCallbackError("CANCEL", error);

    browserResult = "error";
  }

  return redirectToPaymentResult(res, browserResult);
});

// =====================================
// SSLCOMMERZ Instant Payment Notification
// =====================================

const handleIPN = catchAsync(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  try {
    const parsedPayload = SSLCommerzValidation.ipnCallbackSchema.safeParse(
      req.body,
    );

    if (!parsedPayload.success) {
      res.status(400).json({
        success: false,

        message: "Invalid payment notification",
      });

      return;
    }

    const result = await PaymentCallbackService.handleIPN(parsedPayload.data);

    // =====================================
    // Payment Remains Unconfirmed
    // =====================================

    if (result.status === PAYMENT_ATTEMPT_STATUS.PENDING) {
      res.status(503).json({
        success: false,

        message: "Payment outcome is not yet confirmed",
      });

      return;
    }

    // =====================================
    // Verify Final Result Consistency
    // =====================================

    const isVerifiedPayment =
      result.status === PAYMENT_ATTEMPT_STATUS.PAID && result.isVerified;

    const isFailedPayment =
      result.status === PAYMENT_ATTEMPT_STATUS.FAILED && !result.isVerified;

    if (!isVerifiedPayment && !isFailedPayment) {
      res.status(503).json({
        success: false,

        message: "Payment outcome requires reconciliation",
      });

      return;
    }

    // =====================================
    // Acknowledge Processed Notification
    // =====================================

    res.status(200).json({
      success: true,

      message: "Payment notification processed",
    });
  } catch (error) {
    const statusCode = error instanceof AppError ? error.statusCode : 500;

    console.warn("[Payment IPN] Processing unsuccessful", {
      statusCode,
    });

    if (statusCode === 404) {
      res.status(404).json({
        success: false,

        message: "Payment transaction not found",
      });

      return;
    }

    // Keep the response generic.
    // Do not expose internal gateway
    // or database error information.

    res.status(503).json({
      success: false,

      message: "Unable to confirm payment notification",
    });
  }
});

// =====================================
// CUSTOMER PAYMENT QUERY CONTROLLERS
// =====================================

// =====================================
// Customer: Get Own Payment History
// =====================================

const getCustomerPayments = catchAsync(async (req, res) => {
  if (!req.user) {
    throw new AppError(401, "Authentication required");
  }

  // Validate Query Parameters

  const query = PaymentValidation.customerPaymentQuerySchema.parse(req.query);

  // Retrieve Authenticated Customer Payments

  const result = await PaymentQueryService.getCustomerPayments(
    req.user.userId,
    query,
  );

  // Send Paginated Response

  return sendResponse(res, {
    statusCode: 200,

    success: true,

    message: "Payments retrieved successfully",

    data: result.data,

    meta: result.meta,
  });
});

// =====================================
// Customer: Get Own Payment Details
// =====================================

const getCustomerPaymentById = catchAsync(async (req, res) => {
  if (!req.user) {
    throw new AppError(401, "Authentication required");
  }

  // Validate Payment ID

  const paymentId = PaymentValidation.paymentIdSchema.parse(req.params.id);

  // Retrieve Owned Payment

  const result = await PaymentQueryService.getCustomerPaymentById(
    req.user.userId,
    paymentId,
  );

  // Send Payment Details

  return sendResponse(res, {
    statusCode: 200,

    success: true,

    message: "Payment retrieved successfully",

    data: result,
  });
});

// =====================================
// ADMIN PAYMENT QUERY CONTROLLERS
// =====================================

// =====================================
// Admin: Get All Payments
// =====================================

const getAdminPayments = catchAsync(async (req, res) => {
  if (!req.user) {
    throw new AppError(401, "Authentication required");
  }

  // Validate Admin Query Parameters

  const query = PaymentValidation.adminPaymentQuerySchema.parse(req.query);

  // Retrieve All Matching Payments

  const result = await PaymentQueryService.getAdminPayments(query);

  // Send Paginated Response

  return sendResponse(res, {
    statusCode: 200,

    success: true,

    message: "Payments retrieved successfully",

    data: result.data,

    meta: result.meta,
  });
});

// =====================================
// Admin: Get Payment Details
// =====================================

const getAdminPaymentById = catchAsync(async (req, res) => {
  if (!req.user) {
    throw new AppError(401, "Authentication required");
  }

  // Validate Payment ID

  const paymentId = PaymentValidation.paymentIdSchema.parse(req.params.id);

  // Retrieve Administrative Payment Details

  const result = await PaymentQueryService.getAdminPaymentById(paymentId);

  // Send Payment Details

  return sendResponse(res, {
    statusCode: 200,

    success: true,

    message: "Payment retrieved successfully",

    data: result,
  });
});

// =====================================
// Export Payment Controller
// =====================================

export const PaymentController = {
  // Customer Payment Initiation

  initiatePayment,

  // Customer Payment Queries

  getCustomerPayments,

  getCustomerPaymentById,

  // Admin Payment Queries

  getAdminPayments,

  getAdminPaymentById,

  // Gateway Callbacks

  handleSuccess,

  handleFailure,

  handleCancellation,

  handleIPN,
};
