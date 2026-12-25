
import type {
  ErrorRequestHandler,
} from "express";

import mongoose from "mongoose";

import {
  MongoServerError,
} from "mongodb";

import {
  ZodError,
} from "zod";

import AppError from "../utils/AppError.js";

import type {
  IErrorSource,
} from "../interfaces/response.interface.js";

// =====================================
// HTTP Error Interface
// =====================================

interface IHttpError extends Error {
  status?: number;

  statusCode?: number;

  type?: string;
}

// =====================================
// Safe Error Classification
// =====================================

const classifyError = (
  error: unknown
): string => {
  if (error instanceof AppError) {
    return "APPLICATION_ERROR";
  }

  if (error instanceof ZodError) {
    return "VALIDATION_ERROR";
  }

  if (
    error instanceof MongoServerError ||
    error instanceof mongoose.mongo.MongoServerError
  ) {
    return "DATABASE_ERROR";
  }

  if (
    error instanceof mongoose.Error
  ) {
    return "MONGOOSE_ERROR";
  }

  return "UNEXPECTED_ERROR";
};

// =====================================
// Global Error Handler
// =====================================

const errorHandler: ErrorRequestHandler = (
  err: unknown,
  req,
  res,
  next
) => {
  // =====================================
  // Response Already Started
  // =====================================

  if (res.headersSent) {
    // Do not forward a potentially
    // sensitive raw error.

    next(
      new Error(
        "Request processing failed"
      )
    );

    return;
  }

  let statusCode = 500;

  let message =
    "Internal server error";

  let errorSources:
    IErrorSource[] = [];

  // =====================================
  // Standard HTTP Errors
  // =====================================

  if (err instanceof Error) {
    const httpError =
      err as IHttpError;

    statusCode =
      httpError.statusCode ??
      httpError.status ??
      500;

    // Never expose arbitrary error messages.

    switch (statusCode) {
      case 400:
        message = "Invalid request";
        break;

      case 401:
        message = "Authentication required";
        break;

      case 403:
        message = "Access denied";
        break;

      case 404:
        message = "Resource not found";
        break;

      case 409:
        message = "Request conflict";
        break;

      case 413:
        message = "Request payload is too large";
        break;

      case 415:
        message = "Unsupported content type";
        break;

      case 429:
        message = "Too many requests";
        break;

      default:
        message =
          statusCode >= 500
            ? "Internal server error"
            : "Request failed";
    }
  }

  // =====================================
  // Custom Application Error
  // =====================================

  if (err instanceof AppError) {
    statusCode = err.statusCode;

    message =
      statusCode < 500
        ? err.message
        : "Internal server error";
  }

  // =====================================
  // Zod Validation Error
  // =====================================

  else if (err instanceof ZodError) {
    statusCode = 400;

    message = "Validation failed";

    errorSources = err.issues.map(
      (issue) => ({
        path: issue.path.join("."),

        message:
          "Invalid or missing value",
      })
    );
  }

  // =====================================
  // Mongoose Validation Error
  // =====================================

  else if (
    err instanceof
      mongoose.Error.ValidationError
  ) {
    statusCode = 400;

    message = "Validation failed";

    errorSources = Object.values(
      err.errors
    ).map((error) => ({
      path: error.path,

      message:
        "Invalid or missing value",
    }));
  }

  // =====================================
  // Invalid MongoDB Identifier
  // =====================================

  else if (
    err instanceof mongoose.Error.CastError
  ) {
    statusCode = 400;

    message =
      "Invalid resource identifier";

    errorSources = [
      {
        path: err.path,

        message:
          "Invalid identifier",
      },
    ];
  }

  // =====================================
  // Duplicate MongoDB Document
  // =====================================

  else if (
    (
      err instanceof MongoServerError ||

      err instanceof
        mongoose.mongo.MongoServerError
    ) &&

    err.code === 11000
  ) {
    statusCode = 409;

    message =
      "A record with this value already exists";

    // Never expose duplicate field values.

    errorSources = [];
  }

  // =====================================
  // Validate HTTP Status Code
  // =====================================

  if (
    !Number.isInteger(statusCode) ||

    statusCode < 400 ||

    statusCode > 599
  ) {
    statusCode = 500;
  }

  // =====================================
  // Protect Internal Error Information
  // =====================================

  if (statusCode >= 500) {
    message =
      "Internal server error";

    errorSources = [];

    // Only log controlled metadata.
    // Never log raw error objects,
    // messages, stacks, URLs or bodies.

    console.error(
      "[API_ERROR]",
      {
        classification:
          classifyError(err),

        statusCode,

        method:
          req.method,

        timestamp:
          new Date().toISOString(),
      }
    );
  }

  // =====================================
  // Prevent Error Response Caching
  // =====================================

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  // =====================================
  // Send Sanitized Error Response
  // =====================================

  res.status(statusCode).json({
    success: false,

    message,

    errorSources,
  });
};

export default errorHandler;
