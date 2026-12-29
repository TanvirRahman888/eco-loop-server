
import { z } from "zod";

import {
  AI_CONFIG,

  AI_MESSAGE_ROLES,

  AI_MESSAGE_ROLE_VALUES,
} from "../constants/ai.js";

// =====================================
// Conversation Message Validation
// =====================================

const historyMessageSchema = z
  .object({
    role: z.enum(AI_MESSAGE_ROLE_VALUES),

    content: z
      .string()
      .trim()
      .min(1, "Message content is required")
      .max(
        AI_CONFIG.MAX_HISTORY_MESSAGE_LENGTH,
        "History message is too long",
      ),
  })
  .strict();

// =====================================
// AI Chat Request Validation
// =====================================

const chatSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, "Message is required")
      .max(
        AI_CONFIG.MAX_MESSAGE_LENGTH,
        "Message is too long",
      ),

    history: z
      .array(historyMessageSchema)
      .max(
        AI_CONFIG.MAX_HISTORY_MESSAGES,
        "Conversation history is too long",
      )
      .default([]),
  })
  .strict()
  .superRefine((data, context) => {
    const { message, history } = data;

    // =====================================
    // Validate Conversation Length
    // =====================================

    const totalLength =
      message.length +
      history.reduce(
        (total, item) =>
          total + item.content.length,
        0,
      );

    if (
      totalLength >
      AI_CONFIG.MAX_TOTAL_INPUT_LENGTH
    ) {
      context.addIssue({
        code: "custom",

        path: ["history"],

        message:
          "Combined conversation input is too long",
      });
    }

    // =====================================
    // Validate Conversation Message Order
    // =====================================

    for (
      let index = 0;
      index < history.length;
      index += 1
    ) {
      const expectedRole =
        index % 2 === 0
          ? AI_MESSAGE_ROLES.USER
          : AI_MESSAGE_ROLES.ASSISTANT;

      if (
        history[index]?.role !== expectedRole
      ) {
        context.addIssue({
          code: "custom",

          path: ["history", index, "role"],

          message:
            "Conversation messages must alternate between user and assistant",
        });
      }
    }

    // =====================================
    // Require Completed Conversation Turns
    // =====================================

    if (history.length % 2 !== 0) {
      context.addIssue({
        code: "custom",

        path: ["history"],

        message:
          "Conversation history must contain completed user and assistant turns",
      });
    }
  });

// =====================================
// Inferred AI Request Types
// =====================================

export type AIChatInput = z.infer<
  typeof chatSchema
>;

// =====================================
// Export AI Validation Schemas
// =====================================

export const AIValidation = Object.freeze({
  chatSchema,
});
