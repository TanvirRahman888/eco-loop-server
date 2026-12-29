
import {
  AI_CONFIG,

  AI_MESSAGE_ROLES,
} from "../constants/ai.js";

import type {
  IAIChatRequest,

  IAIUsageMetadata,
} from "../interfaces/ai.interface.js";

import AppError from "./AppError.js";

// =====================================
// Gemini Conversation Content
// =====================================

interface IGeminiConversationContent {
  role: "user" | "model";

  parts: Array<{
    text: string;
  }>;
}

// =====================================
// Gemini Usage Input
// =====================================

interface IGeminiUsageInput {
  promptTokenCount?: number;

  candidatesTokenCount?: number;

  totalTokenCount?: number;
}


// =====================================
// Build Untrusted Conversation Context
// =====================================

const buildContents = (
  input: IAIChatRequest,
): IGeminiConversationContent[] => {
  const conversationContext = {
    history: input.history.map(
      (message) => ({
        role: message.role,

        content: message.content,
      }),
    ),

    message: input.message,
  };

  return [
    {
      role: "user",

      parts: [
        {
          text: JSON.stringify(
            conversationContext,
          ),
        },
      ],
    },
  ];
};


// =====================================
// Normalize Generated Response
// =====================================

const normalizeResponse = (
  value: unknown,
): string => {
  if (typeof value !== "string") {
    throw new AppError(
      502,
      "AI assistant returned an invalid response",
    );
  }

  const text = value
    .replace(
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,
      "",
    )
    .trim();

  if (!text) {
    throw new AppError(
      502,
      "AI assistant returned an empty response",
    );
  }

  if (
    text.length >
    AI_CONFIG.MAX_RESPONSE_LENGTH
  ) {
    throw new AppError(
      502,
      "AI assistant response exceeded the supported length",
    );
  }

  return text;
};

// =====================================
// Validate Token Count
// =====================================

const isValidTokenCount = (
  value: unknown,
): value is number => {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
};

// =====================================
// Normalize Gemini Usage Metadata
// =====================================

const normalizeUsage = (
  usage?: IGeminiUsageInput | null,
): IAIUsageMetadata | null => {
  if (!usage) {
    return null;
  }

  const {
    promptTokenCount,

    candidatesTokenCount,

    totalTokenCount,
  } = usage;

  if (
    !isValidTokenCount(promptTokenCount) ||
    !isValidTokenCount(candidatesTokenCount) ||
    !isValidTokenCount(totalTokenCount)
  ) {
    return null;
  }

  return {
    inputTokens: promptTokenCount,

    outputTokens: candidatesTokenCount,

    totalTokens: totalTokenCount,
  };
};

// =====================================
// Export AI Conversation Utilities
// =====================================

export const AIConversation = Object.freeze({
  buildContents,

  normalizeResponse,

  normalizeUsage,
});
