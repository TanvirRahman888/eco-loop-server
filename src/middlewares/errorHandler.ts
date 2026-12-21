import type { ErrorRequestHandler } from "express";

import mongoose from "mongoose";
import { MongoServerError } from "mongodb";
import { ZodError } from "zod";

import config from "../config/env.js";
import AppError from "../utils/AppError.js";

import type {
  IErrorSource,
} from "../interfaces/response.interface.js";

interface IHttpError extends Error {
  status?: number;
  statusCode?: number;
}

const errorHandler: ErrorRequestHandler = (
  err: unknown,
  req,
  res,
  next
) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  let statusCode = 500;

  let message = "Something went wrong";

  let errorSources: IErrorSource[] = [];

  // Standard JavaScript errors
  if (err instanceof Error) {
    const httpError = err as IHttpError;

    statusCode =
      httpError.statusCode ??
      httpError.status ??
      500;

    message = err.message;
  }

  // Custom application error
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  }

  // Zod validation error
  else if (err instanceof ZodError) {
    statusCode = 400;
    message = "Validation failed";

    errorSources = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
  }

  // Mongoose validation error
  else if (
    err instanceof mongoose.Error.ValidationError
  ) {
    statusCode = 400;
    message = "Validation failed";

    errorSources = Object.values(err.errors).map(
      (error) => ({
        path: error.path,
        message: error.message,
      })
    );
  }

  // Invalid MongoDB ObjectId
  else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = "Invalid resource identifier";

    errorSources = [
      {
        path: err.path,
        message: "Invalid identifier",
      },
    ];
  }

  // Duplicate MongoDB document
  else if (
    (err instanceof MongoServerError ||
      err instanceof mongoose.mongo.MongoServerError) &&
    err.code === 11000
  ) {
    statusCode = 409;

    message =
      "A record with this value already exists";

    errorSources = Object.keys(
      err.keyPattern || {}
    ).map((key) => ({
      path: key,
      message: `${key} must be unique`,
    }));
  }

  // Validate HTTP status code
  if (
    !Number.isInteger(statusCode) ||
    statusCode < 400 ||
    statusCode > 599
  ) {
    statusCode = 500;
  }

  // Protect internal error information
  if (statusCode >= 500) {
    console.error(err);

    if (config.nodeEnv === "production") {
      message = "Internal server error";
      errorSources = [];
    }
  }

  res.status(statusCode).json({
    success: false,
    message,
    errorSources,

    ...(config.nodeEnv === "development" &&
      err instanceof Error && {
        stack: err.stack,
      }),
  });
};

export default errorHandler;