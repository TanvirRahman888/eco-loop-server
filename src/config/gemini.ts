
import { GoogleGenAI } from "@google/genai";

import config from "./env.js";

import AppError from "../utils/AppError.js";

// =====================================
// Gemini Client Instance
// =====================================

let geminiClient: GoogleGenAI | null = null;

// =====================================
// AI Feature Availability
// =====================================

const isEnabled = (): boolean => {
  return (
    config.geminiEnabled &&
    config.geminiApiKey !== null
  );
};

// =====================================
// Get Gemini Client
// =====================================

const getClient = (): GoogleGenAI => {
  const apiKey = config.geminiApiKey;

  if (!config.geminiEnabled || !apiKey) {
    throw new AppError(
      503,
      "AI assistant is currently unavailable",
    );
  }

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,

      httpOptions: {
        timeout: config.geminiTimeoutMs,
      },
    });
  }

  return geminiClient;
};

// =====================================
// Get Configured Gemini Model
// =====================================

const getModel = (): string => {
  return config.geminiModel;
};

// =====================================
// Export Gemini Configuration
// =====================================

export const GeminiConfig = Object.freeze({
  isEnabled,

  getClient,

  getModel,
});
