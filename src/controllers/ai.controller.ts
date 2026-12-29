
import AppError from "../utils/AppError.js";

import catchAsync from "../utils/catchAsync.js";

import sendResponse from "../utils/sendResponse.js";

import {
  AIService,
} from "../services/ai.service.js";

// =====================================
// Process Customer AI Chat
// =====================================

const chat = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required",
      );
    }

    const result =
      await AIService.chat(req.body);

    sendResponse(res, {
      statusCode: 200,

      success: true,

      message:
        "AI response generated successfully",

      data: result,
    });
  },
);

// =====================================
// Export AI Controller
// =====================================

export const AIController = {
  chat,
};
