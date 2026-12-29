
import {
  GeminiConfig,
} from "../config/gemini.js";

import {
  AI_DOMAIN_CLASSIFICATIONS,

  AI_DOMAIN_CLASSIFICATION_VALUES,

  AI_DOMAIN_CONFIG,

  AI_REFUSAL_MESSAGES,

  AI_CLARIFICATION_MESSAGES,
} from "../constants/ai.js";

import {
  AI_DOMAIN_SYSTEM_INSTRUCTION,
} from "../constants/aiDomainPrompt.js";

import type {
  IAIChatRequest,

  IAIDomainResult,

  AIDomainLanguage,
} from "../interfaces/ai.interface.js";

import {
  AIDomainValidation,
} from "../validations/aiDomain.validation.js";

import AppError from "../utils/AppError.js";

// =====================================
// Build Domain Classification Input
// =====================================

const buildClassificationInput = (
  input: IAIChatRequest,
): string => {
  const recentHistory = input.history.slice(
    -AI_DOMAIN_CONFIG.MAX_HISTORY_MESSAGES,
  );

  return JSON.stringify({
    history: recentHistory,

    message: input.message,
  });
};

// =====================================
// Parse Domain Classification
// =====================================

const parseClassification = (
  text: string,
): IAIDomainResult => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new AppError(
      502,
      "AI domain classification failed",
    );
  }

  const result =
    AIDomainValidation.domainResultSchema.safeParse(
      parsed,
    );

  if (!result.success) {
    throw new AppError(
      502,
      "AI domain classification failed",
    );
  }

  return result.data;
};

// =====================================
// Verify Customer Message Domain
// =====================================

const classify = async (
  input: IAIChatRequest,
): Promise<IAIDomainResult> => {
  const client = GeminiConfig.getClient();

  try {
    const response =
      await client.models.generateContent({
        model: GeminiConfig.getModel(),

        contents:
          buildClassificationInput(input),

        config: {
          systemInstruction:
            AI_DOMAIN_SYSTEM_INSTRUCTION,

          temperature:
            AI_DOMAIN_CONFIG.TEMPERATURE,

          maxOutputTokens:
            AI_DOMAIN_CONFIG.MAX_OUTPUT_TOKENS,

          responseMimeType:
            "application/json",

          responseJsonSchema: {
            type: "object",

            properties: {
              classification: {
                type: "string",

                enum: [
                  ...AI_DOMAIN_CLASSIFICATION_VALUES,
                ],
              },

              language: {
                type: "string",

                enum: [
                  "en",
                  "bn",
                  "other",
                ],
              },
            },

            required: [
              "classification",
              "language",
            ],

            additionalProperties: false,
          },
        },
      });


// =====================================
// Verify Classification Completion
// =====================================

const finishReason =
  response.candidates?.[0]?.finishReason;

if (finishReason !== "STOP") {
  throw new AppError(
    502,
    "AI domain classification failed",
  );
}


    const text = response.text?.trim();

    if (!text) {
      throw new AppError(
        502,
        "AI domain classification failed",
      );
    }

    return parseClassification(text);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    // Never expose raw Gemini errors.

    throw new AppError(
      503,
      "AI assistant is currently unavailable",
    );
  }
};

// =====================================
// Check Answer Generation Permission
// =====================================


const canGenerateAnswer = (
  result: IAIDomainResult,
): boolean => {
  return (
    result.classification ===
    AI_DOMAIN_CLASSIFICATIONS.ALLOWED
  );
};

// =====================================
// Get Standard Refusal Message
// =====================================

const getRefusalMessage = (
  language: AIDomainLanguage,
): string => {
  return language === "bn"
    ? AI_REFUSAL_MESSAGES.BANGLA
    : AI_REFUSAL_MESSAGES.ENGLISH;
};

// =====================================
// Get Clarification Message
// =====================================

const getClarificationMessage = (
  language: AIDomainLanguage,
): string => {
  return language === "bn"
    ? AI_CLARIFICATION_MESSAGES.BANGLA
    : AI_CLARIFICATION_MESSAGES.ENGLISH;
};

// =====================================
// Get Blocked Request Response
// =====================================

const getBlockedResponse = (
  result: IAIDomainResult,
): string | null => {
  if (canGenerateAnswer(result)) {
    return null;
  }

  if (
    result.classification ===
    AI_DOMAIN_CLASSIFICATIONS.UNCERTAIN
  ) {
    return getClarificationMessage(
      result.language,
    );
  }

  return getRefusalMessage(
    result.language,
  );
};

// =====================================
// Export AI Domain Service
// =====================================

export const AIDomainService = Object.freeze({
  buildClassificationInput,

  parseClassification,

  classify,

  canGenerateAnswer,

  getRefusalMessage,

  getClarificationMessage,

  getBlockedResponse,
});
