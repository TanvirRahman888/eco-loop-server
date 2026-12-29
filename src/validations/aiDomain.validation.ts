
import { z } from "zod";

import {
  AI_DOMAIN_CLASSIFICATION_VALUES,
} from "../constants/ai.js";

// =====================================
// Gemini Domain Classification Schema
// =====================================

const domainResultSchema = z
  .object({
    classification: z.enum(
      AI_DOMAIN_CLASSIFICATION_VALUES,
    ),

    language: z.enum([
      "en",
      "bn",
      "other",
    ]),
  })
  .strict();

// =====================================
// Export Domain Validation
// =====================================

export const AIDomainValidation = Object.freeze({
  domainResultSchema,
});
