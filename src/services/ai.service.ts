
import {
  GeminiConfig,
} from "../config/gemini.js";

import {
  AI_CONFIG,
  AI_MESSAGE_ROLES,
} from "../constants/ai.js";

import type {
  IAIChatResponse,
  IAIUsageMetadata,
} from "../interfaces/ai.interface.js";

import {
  AIValidation,
} from "../validations/ai.validation.js";

import {
  AIDomainService,
} from "./aiDomain.service.js";

import {
  AIKnowledgeService,
} from "./aiKnowledge.service.js";

import {
  AIOutputService,
} from "./aiOutput.service.js";

import {
  AIConversation,
} from "../utils/aiConversation.js";

import {
  AIContext,
} from "../utils/aiContext.js";

import {
  AINavigation,
} from "../utils/aiNavigation.js";

import AppError from "../utils/AppError.js";

// =====================================
// Build Standard AI Chat Response
// =====================================

const buildChatResponse = (
  content: string,

  usage: IAIUsageMetadata | null = null,
): IAIChatResponse => ({
  message: {
    role: AI_MESSAGE_ROLES.ASSISTANT,

    content,
  },

  model: GeminiConfig.getModel(),

  usage,

  createdAt: new Date().toISOString(),
});

// =====================================
// Process AI Chat Request
// =====================================

const chat = async (
  payload: unknown,
): Promise<IAIChatResponse> => {
  // =====================================
  // Verify AI Availability
  // =====================================

  if (!GeminiConfig.isEnabled()) {
    throw new AppError(
      503,
      "AI assistant is currently unavailable",
    );
  }

  // =====================================
  // Validate Customer Input
  // =====================================

  const input =
    AIValidation.chatSchema.parse(payload);

  // =====================================
  // Classify Customer Request
  // =====================================

  const domainResult =
    await AIDomainService.classify(input);

  const blockedResponse =
    AIDomainService.getBlockedResponse(
      domainResult,
    );

  // =====================================
  // Stop Prohibited or Uncertain Requests
  // =====================================

  if (blockedResponse !== null) {
    return buildChatResponse(
      blockedResponse,
    );
  }

  // =====================================
  // Retrieve Active Category Knowledge
  // =====================================

  const knowledgeContext =
    await AIKnowledgeService
      .getActiveCategoryContext();

  // =====================================
  // Build Trusted System Instructions
  // =====================================

  const systemInstruction =
    AIContext.buildSystemInstruction(
      knowledgeContext.categories,

      knowledgeContext.isComplete,
    );

  // =====================================
  // Build Gemini Conversation Content
  // =====================================

  const contents =
    AIConversation.buildContents(input);

  const client =
    GeminiConfig.getClient();

  try {
    // =====================================
    // Generate Assistant Response
    // =====================================

    const response =
      await client.models.generateContent({
        model: GeminiConfig.getModel(),

        contents,

        config: {
          systemInstruction,

          temperature:
            AI_CONFIG.TEMPERATURE,

          maxOutputTokens:
            AI_CONFIG.MAX_OUTPUT_TOKENS,
        },
      });

    // =====================================
    // Verify Generation Completion
    // =====================================

    const finishReason =
      response.candidates?.[0]?.finishReason;

    if (finishReason !== "STOP") {
      throw new AppError(
        502,
        "AI assistant could not complete the response",
      );
    }

    // =====================================
    // Normalize Generated Content
    // =====================================

    const content =
      AIConversation.normalizeResponse(
        response.text,
      );

    // =====================================
    // Programmatic Navigation Validation
    // =====================================

    const navigationResult =
      AINavigation.validateResponse(content);

    if (!navigationResult.isValid) {
      // Log only a controlled violation code.
      // Never log the generated response,
      // customer message, URLs, or credentials.

      console.warn(
        "[AI_NAVIGATION_BLOCKED]",
        {
          violation:
            navigationResult.violation,

          timestamp:
            new Date().toISOString(),
        },
      );

      return buildChatResponse(
        AIOutputService.getFallbackMessage(
          domainResult.language,
        ),
      );
    }

    // =====================================
    // Verify Generated Answer
    // =====================================

    const verification =
      await AIOutputService.verify(
        input,

        content,

        knowledgeContext,
      );

    // =====================================
    // Block Unapproved Generated Answers
    // =====================================

    if (
      !AIOutputService.canReleaseResponse(
        verification,
      )
    ) {
      return buildChatResponse(
        AIOutputService.getFallbackMessage(
          domainResult.language,
        ),
      );
    }

    // =====================================
    // Normalize Generation Usage Metadata
    // =====================================

    const usage =
      AIConversation.normalizeUsage(
        response.usageMetadata,
      );

    // =====================================
    // Release Verified Assistant Response
    // =====================================

    return buildChatResponse(
      content,

      usage,
    );

  } catch (error: unknown) {
    // =====================================
    // Preserve Controlled Application Errors
    // =====================================

    if (error instanceof AppError) {
      throw error;
    }

    // =====================================
    // Sanitize Unexpected Provider Errors
    // =====================================

    throw new AppError(
      503,
      "AI assistant is currently unavailable",
    );
  }
};

// =====================================
// Export AI Service
// =====================================

export const AIService = Object.freeze({
  buildChatResponse,

  chat,
});
