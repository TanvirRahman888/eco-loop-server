
import { z } from "zod";

import {
  AI_OUTPUT_CLASSIFICATION_VALUES,
} from "../constants/ai.js";

// =====================================
// AI Output Verification Schema
// =====================================

const outputResultSchema = z
  .object({
    classification: z.enum(
      AI_OUTPUT_CLASSIFICATION_VALUES,
    ),
  })
  .strict();

// =====================================
// Export Output Validation
// =====================================

export const AIOutputValidation = Object.freeze({
  outputResultSchema,
});
