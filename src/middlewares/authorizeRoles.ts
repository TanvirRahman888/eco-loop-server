import type {
  RequestHandler,
} from "express";

import type {
  UserRole,
} from "../constants/roles.js";

import AppError from "../utils/AppError.js";

// =====================================
// Role-Based Authorization Middleware
// =====================================

const authorizeRoles = (
  ...allowedRoles: UserRole[]
): RequestHandler => {
  return (req, _res, next): void => {
    try {
      // Check authenticated user
      if (!req.user) {
        throw new AppError(
          401,
          "Authentication is required"
        );
      }

      // Check user permissions
      if (
        !allowedRoles.includes(req.user.role)
      ) {
        throw new AppError(
          403,
          "You do not have permission to access this resource"
        );
      }

      next();
    } catch (error: unknown) {
      next(error);
    }
  };
};

export default authorizeRoles;