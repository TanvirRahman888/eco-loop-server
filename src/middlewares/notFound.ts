
import type {
  RequestHandler,
} from "express";

import AppError from "../utils/AppError.js";

// =====================================
// Not Found Middleware
// =====================================

const notFound: RequestHandler = (
  _req,
  _res,
  next
): void => {
  next(
    new AppError(
      404,
      "Route not found"
    )
  );
};

export default notFound;
