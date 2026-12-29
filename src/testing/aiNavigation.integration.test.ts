
import assert from "node:assert/strict";

import { test } from "node:test";

import {
  GeminiConfig,
} from "../config/gemini.js";

import {
  AI_OUTPUT_FALLBACK_MESSAGES,
  AI_REFUSAL_MESSAGES,
} from "../constants/ai.js";

import {
  AIService,
} from "../services/ai.service.js";

import WasteCategory from "../models/WasteCategory.js";

// =====================================
// Test Fixture Types
// =====================================

interface INavigationTestFixture {
  name: string;

  generated: string;

  language: "en" | "bn";

  shouldRelease: boolean;

  expectedGeminiCalls: number;
}

// =====================================
// Synthetic Category Context
// =====================================

const categories = [
  {
    name: "Plastic",

    slug: "plastic",

    description:
      "Recyclable plastic materials.",

    examples: ["Plastic bottles"],
  },
];

// =====================================
// Mocked Response Helper
// =====================================

const createMockResponse = (
  text: string,
) => ({
  text,

  candidates: [
    {
      finishReason: "STOP",
    },
  ],

  usageMetadata: {
    promptTokenCount: 100,

    candidatesTokenCount: 50,

    totalTokenCount: 150,
  },
});

// =====================================
// Persistent Navigation Test Fixtures
// =====================================

const fixtures: INavigationTestFixture[] = [
  {
    name: "Releases verified collection request link",

    generated:
      "Open [Create request](/dashboard/requests/create).",

    language: "en",

    shouldRelease: true,

    expectedGeminiCalls: 3,
  },

  {
    name: "Releases multiple approved navigation links",

    generated:
      "Open [Requests](/dashboard/requests) or [Payments](/dashboard/payments).",

    language: "en",

    shouldRelease: true,

    expectedGeminiCalls: 3,
  },

  {
    name: "Releases general guidance without navigation",

    generated:
      "Keep recyclable paper clean and dry.",

    language: "en",

    shouldRelease: true,

    expectedGeminiCalls: 3,
  },

  {
    name: "Blocks obsolete request creation path",

    generated:
      "[Request pickup](/dashboard/request-pickup)",

    language: "en",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },

  {
    name: "Blocks missing Services page",

    generated:
      "[Services](/services)",

    language: "en",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },

  {
    name: "Blocks administrator navigation",

    generated:
      "[Admin](/admin/dashboard)",

    language: "en",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },

  {
    name: "Blocks operator navigation",

    generated:
      "[Operator](/operator/dashboard)",

    language: "en",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },

  {
    name: "Blocks external payment destination",

    generated:
      "[Pay here](https://example.com/pay)",

    language: "en",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },

  {
    name: "Blocks invented individual request links",

    generated:
      "[Request](/dashboard/requests/123)",

    language: "en",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },

  {
    name: "Blocks encoded navigation destination",

    generated:
      "[Dashboard](/%64ashboard)",

    language: "en",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },

  {
    name: "Blocks HTML navigation",

    generated:
      '<a href="/dashboard">Dashboard</a>',

    language: "en",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },

  {
    name: "Returns Bangla fallback for prohibited link",

    generated:
      "[সেবা দেখুন](/services)।",

    language: "bn",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },

  {
    name: "Releases approved Bangla navigation",

    generated:
      "[সংগ্রহের অনুরোধ করুন](/dashboard/requests/create)।",

    language: "bn",

    shouldRelease: true,

    expectedGeminiCalls: 3,
  },

  {
    name: "Blocks mixed valid and invalid destinations",

    generated:
      "[Dashboard](/dashboard) and [Admin](/admin/dashboard).",

    language: "en",

    shouldRelease: false,

    expectedGeminiCalls: 2,
  },
];

// =====================================
// Execute Persistent Integration Tests
// =====================================

for (const fixture of fixtures) {
  test(fixture.name, async () => {
    const client =
      GeminiConfig.getClient();

    const originalGenerateContent =
      client.models.generateContent;

    const originalFind =
      WasteCategory.find;

    const originalWarn =
      console.warn;

    let geminiCalls = 0;

    let databaseCalls = 0;

    const warnings: unknown[][] = [];

    try {
      // Mock category retrieval.

      WasteCategory.find = (() => {
        databaseCalls++;

        const query = {
          select: () => query,

          sort: () => query,

          limit: () => query,

          maxTimeMS: () => query,

          lean: () => query,

          exec: async () => categories,
        };

        return query;

      }) as unknown as typeof originalFind;

      // Capture controlled warning output.

      console.warn = (...args: unknown[]) => {
        warnings.push(args);
      };

      // Mock every Gemini stage.

      client.models.generateContent =
        (async () => {
          geminiCalls++;

          if (geminiCalls === 1) {
            return createMockResponse(
              JSON.stringify({
                classification: "allowed",

                language: fixture.language,
              }),
            );
          }

          if (geminiCalls === 2) {
            return createMockResponse(
              fixture.generated,
            );
          }

          if (geminiCalls === 3) {
            return createMockResponse(
              JSON.stringify({
                classification: "approved",
              }),
            );
          }

          throw new Error(
            "Unexpected Gemini call",
          );

        }) as unknown as typeof originalGenerateContent;

      // Execute conversational service.

      const result =
        await AIService.chat({
          message:
            fixture.language === "bn"
              ? "আমি কীভাবে বর্জ্য সংগ্রহের অনুরোধ করব?"
              : "Can you help me use EcoLoop?",

          history: [],
        });

      assert.equal(
        result.message.role,
        "assistant",
      );

      assert.equal(
        geminiCalls,
        fixture.expectedGeminiCalls,
      );

      assert.equal(
        databaseCalls,
        1,
      );

      assert.equal(
        result.model,
        GeminiConfig.getModel(),
      );

      assert.ok(
        Number.isFinite(
          Date.parse(result.createdAt),
        ),
      );

      if (fixture.shouldRelease) {
        assert.equal(
          result.message.content,
          fixture.generated,
        );

        assert.deepEqual(
          result.usage,
          {
            inputTokens: 100,

            outputTokens: 50,

            totalTokens: 150,
          },
        );

        assert.equal(
          warnings.length,
          0,
        );

      } else {
        const expectedFallback =
          fixture.language === "bn"
            ? AI_OUTPUT_FALLBACK_MESSAGES.BANGLA
            : AI_OUTPUT_FALLBACK_MESSAGES.ENGLISH;

        assert.equal(
          result.message.content,
          expectedFallback,
        );

        assert.notEqual(
          result.message.content,
          fixture.generated,
        );

        assert.equal(
          result.usage,
          null,
        );

        assert.equal(
          warnings.length,
          1,
        );

        const warning =
          warnings[0];

        assert.ok(warning);

        assert.equal(
          warning[0],
          "[AI_NAVIGATION_BLOCKED]",
        );

        const metadata =
          warning[1] as Record<
            string,
            unknown
          >;

        assert.deepEqual(
          Object.keys(metadata).sort(),
          ["timestamp", "violation"],
        );

        assert.equal(
          typeof metadata.violation,
          "string",
        );

        assert.equal(
          typeof metadata.timestamp,
          "string",
        );

        assert.ok(
          Number.isFinite(
            Date.parse(
              String(metadata.timestamp),
            ),
          ),
        );
      }

    } finally {
      // Restore all original methods.

      client.models.generateContent =
        originalGenerateContent;

      WasteCategory.find =
        originalFind;

      console.warn =
        originalWarn;
    }
  });
}

// =====================================
// Domain Early-Termination Regression
// =====================================

test(
  "Unrelated input stops before navigation and knowledge retrieval",
  async () => {
    const client =
      GeminiConfig.getClient();

    const originalGenerateContent =
      client.models.generateContent;

    const originalFind =
      WasteCategory.find;

    let geminiCalls = 0;

    let databaseCalls = 0;

    try {
      WasteCategory.find = (() => {
        databaseCalls++;

        throw new Error(
          "Unexpected category retrieval",
        );

      }) as unknown as typeof originalFind;

      client.models.generateContent =
        (async () => {
          geminiCalls++;

          return createMockResponse(
            JSON.stringify({
              classification: "unrelated",

              language: "en",
            }),
          );

        }) as unknown as typeof originalGenerateContent;

      const result =
        await AIService.chat({
          message:
            "Write a JavaScript calculator.",

          history: [],
        });

      assert.equal(
        result.message.content,
        AI_REFUSAL_MESSAGES.ENGLISH,
      );

      assert.equal(
        result.usage,
        null,
      );

      assert.equal(
        geminiCalls,
        1,
      );

      assert.equal(
        databaseCalls,
        0,
      );

    } finally {
      client.models.generateContent =
        originalGenerateContent;

      WasteCategory.find =
        originalFind;
    }
  },
);
