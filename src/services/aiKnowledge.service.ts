
import WasteCategory from "../models/WasteCategory.js";

import {
  AI_CONFIG,
} from "../constants/ai.js";

import type {
  IAIKnowledgeContext,

  IAIWasteCategoryContext,
} from "../interfaces/ai.interface.js";

import {
  AIContext,
} from "../utils/aiContext.js";

// =====================================
// AI Knowledge Query Configuration
// =====================================

const KNOWLEDGE_QUERY_TIMEOUT_MS = 3000;

// =====================================
// Prepare Waste Category Context
// =====================================

const prepareCategoryContext = (
  categories: readonly IAIWasteCategoryContext[],
): IAIKnowledgeContext => {
  const hasAdditionalCategories =
    categories.length >
    AI_CONFIG.MAX_CONTEXT_CATEGORIES;

  const limitedCategories = categories.slice(
    0,

    AI_CONFIG.MAX_CONTEXT_CATEGORIES,
  );

  const sanitizedCategories =
    AIContext.sanitizeCategories(
      limitedCategories,
    );

  const hasRemovedCategories =
    sanitizedCategories.length !==
    limitedCategories.length;

  return {
    categories: sanitizedCategories,

    isComplete:
      !hasAdditionalCategories &&
      !hasRemovedCategories,
  };
};

// =====================================
// Retrieve Active Waste Categories
// =====================================

const getActiveCategoryContext =
  async (): Promise<IAIKnowledgeContext> => {
    try {
      const categories = await WasteCategory.find({
        isActive: true,
      })
        .select({
          _id: 0,

          name: 1,

          slug: 1,

          description: 1,

          examples: 1,
        })
        .sort({
          name: 1,

          _id: 1,
        })
        .limit(
          AI_CONFIG.MAX_CONTEXT_CATEGORIES + 1,
        )
        .maxTimeMS(
          KNOWLEDGE_QUERY_TIMEOUT_MS,
        )
        .lean()
        .exec();

      return prepareCategoryContext(
        categories,
      );
    } catch {
      // Never expose raw database errors,
      // connection details or category records.

      console.warn(
        "[AI_KNOWLEDGE_UNAVAILABLE]",
        {
          timestamp:
            new Date().toISOString(),
        },
      );

      // Allow general recycling guidance
      // without inventing platform categories.

      return {
        categories: [],

        isComplete: false,
      };
    }
  };

// =====================================
// Build Current Assistant Instructions
// =====================================

const getSystemInstruction =
  async (): Promise<string> => {
    const context =
      await getActiveCategoryContext();

    return AIContext.buildSystemInstruction(
      context.categories,

      context.isComplete,
    );
  };

// =====================================
// Export AI Knowledge Service
// =====================================

export const AIKnowledgeService =
  Object.freeze({
    prepareCategoryContext,

    getActiveCategoryContext,

    getSystemInstruction,
  });
