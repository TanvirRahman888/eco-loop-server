import type {
  RequestHandler,
} from "express";

import AppError from "../utils/AppError.js";

import {
  verifyJwt,
} from "../utils/verifyJwt.js";

import {
  AuthService,
} from "../services/auth.service.js";

import type {
  IJwtPayload,
} from "../interfaces/jwt.interface.js";

// =====================================
// Authentication Middleware
// =====================================

const requireAuth: RequestHandler = async (
  req,
  _res,
  next
): Promise<void> => {
  try {
    // Get authorization header
    const authorization =
      req.headers.authorization;

    if (!authorization) {
      throw new AppError(
        401,
        "Authorization header is required"
      );
    }

    // Extract Bearer token
    const match = authorization.match(
      /^Bearer\s+(\S+)$/i
    );

    const token = match?.[1];

    if (!token) {
      throw new AppError(
        401,
        "Invalid authorization header format"
      );
    }

    // Verify JWT
    let payload: IJwtPayload;

    try {
      payload = await verifyJwt(token);
    } catch {
      throw new AppError(
        401,
        "Invalid or expired access token"
      );
    }

    // Validate current session and user
    const user =
      await AuthService.validateAuthenticatedUser(
        payload
      );

    // Attach authenticated user to request
    req.user = user;

    next();
  } catch (error: unknown) {
    next(error);
  }
};

export default requireAuth;