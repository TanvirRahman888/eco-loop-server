
import {
  GeminiConfig,
} from "../config/gemini.js";

import {
  AI_OUTPUT_CLASSIFICATIONS,

  AI_OUTPUT_CLASSIFICATION_VALUES,

  AI_OUTPUT_CONFIG,

  AI_OUTPUT_FALLBACK_MESSAGES,
} from "../constants/ai.js";

import {
  AI_OUTPUT_SYSTEM_INSTRUCTION,
} from "../constants/aiOutputPrompt.js";

import type {
  IAIChatRequest,

  IAIKnowledgeContext,

  IAIOutputVerificationResult,

  AIDomainLanguage,
} from "../interfaces/ai.interface.js";

import {
  AIOutputValidation,
} from "../validations/aiOutput.validation.js";

import {
  AIContext,
} from "../utils/aiContext.js";

import AppError from "../utils/AppError.js";

// =====================================
// Build Output Verification Input
// =====================================

const buildVerificationInput = (
  input: IAIChatRequest,

  response: string,

  knowledgeContext: IAIKnowledgeContext,
): string => {
  const categories =
    AIContext.sanitizeCategories(
      knowledgeContext.categories,
    );

  return JSON.stringify({
    message: input.message,

    history: input.history.slice(
      -AI_OUTPUT_CONFIG.MAX_HISTORY_MESSAGES,
    ),

    response,

    knowledgeContext: {
      categories,

      isComplete:
        knowledgeContext.isComplete &&
        categories.length ===
          knowledgeContext.categories.length,
    },
  });
};

// =====================================
// Parse Output Verification Result
// =====================================

const parseVerificationResult = (
  text: string,
): IAIOutputVerificationResult => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new AppError(
      502,
      "AI response verification failed",
    );
  }

  const result =
    AIOutputValidation.outputResultSchema.safeParse(
      parsed,
    );

  if (!result.success) {
    throw new AppError(
      502,
      "AI response verification failed",
    );
  }

  return result.data;
};

// =====================================
// Verify Generated Assistant Response
// =====================================

const verify = async (
  input: IAIChatRequest,

  response: string,

  knowledgeContext: IAIKnowledgeContext,
): Promise<IAIOutputVerificationResult> => {
  const client = GeminiConfig.getClient();

  try {
    const verification =
      await client.models.generateContent({
        model: GeminiConfig.getModel(),

        contents: buildVerificationInput(
          input,

          response,

          knowledgeContext,
        ),

        config: {
          systemInstruction:
            AI_OUTPUT_SYSTEM_INSTRUCTION,

          temperature:
            AI_OUTPUT_CONFIG.TEMPERATURE,

          maxOutputTokens:
            AI_OUTPUT_CONFIG.MAX_OUTPUT_TOKENS,

          responseMimeType:
            "application/json",

          responseJsonSchema: {
            type: "object",

            properties: {
              classification: {
                type: "string",

                enum: [
                  ...AI_OUTPUT_CLASSIFICATION_VALUES,
                ],
              },
            },

            required: [
              "classification",
            ],

            additionalProperties: false,
          },
        },
      });

    const finishReason =
      verification.candidates?.[0]?.finishReason;

    if (finishReason !== "STOP") {
      throw new AppError(
        502,
        "AI response verification failed",
      );
    }

    const text = verification.text?.trim();

    if (!text) {
      throw new AppError(
        502,
        "AI response verification failed",
      );
    }

    return parseVerificationResult(text);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    // Never expose the raw provider response,
    // proposed answer, credentials, or error details.

    throw new AppError(
      503,
      "AI assistant is currently unavailable",
    );
  }
};

// =====================================
// Verify Response Release Permission
// =====================================

const canReleaseResponse = (
  result: IAIOutputVerificationResult,
): boolean => {
  return (
    result.classification ===
    AI_OUTPUT_CLASSIFICATIONS.APPROVED
  );
};

// =====================================
// Get Safe Fallback Response
// =====================================

const getFallbackMessage = (
  language: AIDomainLanguage,
): string => {
  return language === "bn"
    ? AI_OUTPUT_FALLBACK_MESSAGES.BANGLA
    : AI_OUTPUT_FALLBACK_MESSAGES.ENGLISH;
};

// =====================================
// Export AI Output Service
// =====================================

export const AIOutputService = Object.freeze({
  buildVerificationInput,

  parseVerificationResult,

  verify,

  canReleaseResponse,

  getFallbackMessage,
});
