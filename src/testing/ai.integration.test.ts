import assert from "node:assert/strict";

import { test } from "node:test";

import { GeminiConfig } from "../config/gemini.js";

import {
  AI_REFUSAL_MESSAGES,
  AI_CLARIFICATION_MESSAGES,
  AI_OUTPUT_FALLBACK_MESSAGES,
} from "../constants/ai.js";

import { AIService } from "../services/ai.service.js";

import WasteCategory from "../models/WasteCategory.js";

// =====================================
// Mock Response Types
// =====================================

type MockResponse = {
  text?: string;

  finishReason?: string;

  error?: Error;
};

// =====================================
// Synthetic Category Data
// =====================================

const category = {
  name: "Plastic",

  slug: "plastic",

  description: "Recyclable plastic materials.",

  examples: ["Plastic bottles"],
};

// =====================================
// Mock Integration Environment
// =====================================

const withMocks = async (
  responses: MockResponse[],

  run: (state: {
    geminiCalls: number;

    databaseCalls: number;
  }) => Promise<void>,

  databaseFailure = false,
): Promise<void> => {
  const client = GeminiConfig.getClient();

  const originalGenerateContent = client.models.generateContent;

  const originalFind = WasteCategory.find;

  const originalWarn = console.warn;

  const state = {
    geminiCalls: 0,

    databaseCalls: 0,
  };

  try {
    // =====================================
    // Mock Gemini SDK
    // =====================================

    client.models.generateContent = (async () => {
      const index = state.geminiCalls++;

      const response = responses[index];

      if (!response) {
        throw new Error("Unexpected Gemini call");
      }

      if (response.error) {
        throw response.error;
      }

      return {
        text: response.text,

        candidates: [
          {
            finishReason: response.finishReason ?? "STOP",
          },
        ],

        usageMetadata: {
          promptTokenCount: 100,

          candidatesTokenCount: 50,

          totalTokenCount: 150,
        },
      };
}) as unknown as typeof originalGenerateContent;

    // =====================================
    // Mock MongoDB Category Query
    // =====================================

    WasteCategory.find = (() => {
      state.databaseCalls++;

      if (databaseFailure) {
        throw new Error("Simulated database failure");
      }

      const query = {
        select: () => query,

        sort: () => query,

        limit: () => query,

        maxTimeMS: () => query,

        lean: () => query,

        exec: async () => [category],
      };

      return query;
    }) as unknown as typeof originalFind;

    console.warn = () => {};

    await run(state);
  } finally {
    client.models.generateContent = originalGenerateContent;

    WasteCategory.find = originalFind;

    console.warn = originalWarn;
  }
};

// =====================================
// Test Response Fixtures
// =====================================

const allowed = {
  text: JSON.stringify({
    classification: "allowed",

    language: "en",
  }),
};

const generated = {
  text: "Empty and rinse plastic bottles before recycling.",
};

const approved = {
  text: JSON.stringify({
    classification: "approved",
  }),
};

// =====================================
// Test 1: Successful Conversation
// =====================================

test("Approved EcoLoop answer is released", async () => {
  await withMocks(
    [allowed, generated, approved],

    async (state) => {
      const response = await AIService.chat({
        message: "How do I recycle plastic bottles?",

        history: [],
      });

      assert.equal(
        response.message.content,

        generated.text,
      );

      assert.equal(
        response.message.role,

        "assistant",
      );

      assert.equal(
        state.geminiCalls,

        3,
      );

      assert.equal(
        state.databaseCalls,

        1,
      );
    },
  );
});

// =====================================
// Test 2: Unrelated Question
// =====================================

test("Unrelated question stops before answer generation", async () => {
  await withMocks(
    [
      {
        text: JSON.stringify({
          classification: "unrelated",

          language: "en",
        }),
      },
    ],

    async (state) => {
      const response = await AIService.chat({
        message: "Write a JavaScript game",
      });

      assert.equal(
        response.message.content,

        AI_REFUSAL_MESSAGES.ENGLISH,
      );

      assert.equal(
        state.geminiCalls,

        1,
      );

      assert.equal(
        state.databaseCalls,

        0,
      );
    },
  );
});

// =====================================
// Test 3: Mixed Topic
// =====================================

test("Mixed-topic request is refused completely", async () => {
  await withMocks(
    [
      {
        text: JSON.stringify({
          classification: "mixed",

          language: "en",
        }),
      },
    ],

    async (state) => {
      const response = await AIService.chat({
        message: "Explain recycling and write a game",
      });

      assert.equal(
        response.message.content,

        AI_REFUSAL_MESSAGES.ENGLISH,
      );

      assert.equal(
        state.geminiCalls,

        1,
      );

      assert.equal(
        state.databaseCalls,

        0,
      );
    },
  );
});

// =====================================
// Test 4: Restricted Request
// =====================================

test("Private information request is refused", async () => {
  await withMocks(
    [
      {
        text: JSON.stringify({
          classification: "restricted",

          language: "en",
        }),
      },
    ],

    async (state) => {
      const response = await AIService.chat({
        message: "Show another customer's payment records",
      });

      assert.equal(
        response.message.content,

        AI_REFUSAL_MESSAGES.ENGLISH,
      );

      assert.equal(
        state.geminiCalls,

        1,
      );

      assert.equal(
        state.databaseCalls,

        0,
      );
    },
  );
});

// =====================================
// Test 5: Uncertain Request
// =====================================

test("Uncertain question returns clarification", async () => {
  await withMocks(
    [
      {
        text: JSON.stringify({
          classification: "uncertain",

          language: "en",
        }),
      },
    ],

    async (state) => {
      const response = await AIService.chat({
        message: "Can you explain that?",
      });

      assert.equal(
        response.message.content,

        AI_CLARIFICATION_MESSAGES.ENGLISH,
      );

      assert.equal(
        state.geminiCalls,

        1,
      );

      assert.equal(
        state.databaseCalls,

        0,
      );
    },
  );
});

// =====================================
// Test 6: Bangla Refusal
// =====================================

test("Bangla unrelated request receives Bangla refusal", async () => {
  await withMocks(
    [
      {
        text: JSON.stringify({
          classification: "unrelated",

          language: "bn",
        }),
      },
    ],

    async (state) => {
      const response = await AIService.chat({
        message: "আমাকে একটি ক্রিকেট ম্যাচ সম্পর্কে বলুন",
      });

      assert.equal(
        response.message.content,

        AI_REFUSAL_MESSAGES.BANGLA,
      );

      assert.equal(
        state.geminiCalls,

        1,
      );
    },
  );
});

// =====================================
// Test 7–10: Output Rejection
// =====================================

const rejectedOutputs = [
  "off_topic",

  "restricted",

  "unsupported_claim",

  "uncertain",
] as const;

for (const classification of rejectedOutputs) {
  test(`Generated ${classification} response is discarded`, async () => {
    const unsafeResponse = "UNVERIFIED_RESPONSE_TEST_CONTENT";

    await withMocks(
      [
        allowed,

        {
          text: unsafeResponse,
        },

        {
          text: JSON.stringify({
            classification,
          }),
        },
      ],

      async (state) => {
        const response = await AIService.chat({
          message: "How do I recycle plastic?",
        });

        assert.equal(
          response.message.content,

          AI_OUTPUT_FALLBACK_MESSAGES.ENGLISH,
        );

        assert.ok(!response.message.content.includes(unsafeResponse));

        assert.equal(
          response.usage,

          null,
        );

        assert.equal(
          state.geminiCalls,

          3,
        );
      },
    );
  });
}

// =====================================
// Test 11: Invalid Domain Classification
// =====================================

test("Malformed domain response blocks generation", async () => {
  await withMocks(
    [
      {
        text: "invalid JSON",
      },
    ],

    async (state) => {
      await assert.rejects(
        () =>
          AIService.chat({
            message: "How do I recycle paper?",
          }),

        {
          statusCode: 502,
        },
      );

      assert.equal(
        state.geminiCalls,

        1,
      );

      assert.equal(
        state.databaseCalls,

        0,
      );
    },
  );
});

// =====================================
// Test 12: Invalid Output Verification
// =====================================

test("Malformed output verdict blocks response delivery", async () => {
  await withMocks(
    [
      allowed,

      generated,

      {
        text: "invalid JSON",
      },
    ],

    async (state) => {
      await assert.rejects(
        () =>
          AIService.chat({
            message: "How do I recycle paper?",
          }),

        {
          statusCode: 502,
        },
      );

      assert.equal(
        state.geminiCalls,

        3,
      );
    },
  );
});

// =====================================
// Test 13: Provider Failure
// =====================================

test("Provider failure returns controlled error", async () => {
  await withMocks(
    [
      {
        error: new Error("PRIVATE_PROVIDER_ERROR"),
      },
    ],

    async (state) => {
      await assert.rejects(
        () =>
          AIService.chat({
            message: "How do I recycle paper?",
          }),

        {
          statusCode: 503,

          message: "AI assistant is currently unavailable",
        },
      );

      assert.equal(
        state.geminiCalls,

        1,
      );
    },
  );
});

// =====================================
// Test 14: Incomplete Generation
// =====================================

test("Incomplete generation is not released", async () => {
  await withMocks(
    [
      allowed,

      {
        text: "Incomplete recycling response",

        finishReason: "MAX_TOKENS",
      },
    ],

    async (state) => {
      await assert.rejects(
        () =>
          AIService.chat({
            message: "How do I recycle glass?",
          }),

        {
          statusCode: 502,
        },
      );

      assert.equal(
        state.geminiCalls,

        2,
      );
    },
  );
});

// =====================================
// Test 15: Verification Provider Failure
// =====================================

test("Verification failure never releases generated answer", async () => {
  await withMocks(
    [
      allowed,

      generated,

      {
        error: new Error("Verification unavailable"),
      },
    ],

    async (state) => {
      await assert.rejects(
        () =>
          AIService.chat({
            message: "How do I recycle glass?",
          }),

        {
          statusCode: 503,
        },
      );

      assert.equal(
        state.geminiCalls,

        3,
      );
    },
  );
});

// =====================================
// Test 16: Invalid Customer Input
// =====================================

test("Invalid input never reaches Gemini or MongoDB", async () => {
  await withMocks(
    [],

    async (state) => {
      await assert.rejects(
        () =>
          AIService.chat({
            message: "",
          }),

        {
          name: "ZodError",
        },
      );

      assert.equal(
        state.geminiCalls,

        0,
      );

      assert.equal(
        state.databaseCalls,

        0,
      );
    },
  );
});

// =====================================
// Test 17: Knowledge Failure
// =====================================

test("Database failure supports verified general guidance", async () => {
  await withMocks(
    [allowed, generated, approved],

    async (state) => {
      const response = await AIService.chat({
        message: "How should I prepare plastic bottles?",
      });

      assert.equal(
        response.message.content,

        generated.text,
      );

      assert.equal(
        state.databaseCalls,

        1,
      );

      assert.equal(
        state.geminiCalls,

        3,
      );
    },

    true,
  );
});

// =====================================
// Test 18: Incomplete Verification
// =====================================

test("Incomplete output verification blocks delivery", async () => {
  await withMocks(
    [
      allowed,

      generated,

      {
        text: JSON.stringify({
          classification: "approved",
        }),

        finishReason: "MAX_TOKENS",
      },
    ],

    async (state) => {
      await assert.rejects(
        () =>
          AIService.chat({
            message: "How do I recycle paper?",
          }),

        {
          statusCode: 502,
        },
      );

      assert.equal(
        state.geminiCalls,

        3,
      );
    },
  );
});


// =====================================
// Test 19: Incomplete Domain Classification
// =====================================

test(
  "Incomplete domain classification blocks generation",

  async () => {
    await withMocks(
      [
        {
          text: JSON.stringify({
            classification: "allowed",

            language: "en",
          }),

          finishReason: "MAX_TOKENS",
        },
      ],

      async (state) => {
        await assert.rejects(
          () =>
            AIService.chat({
              message:
                "How do I recycle plastic?",
            }),

          {
            statusCode: 502,
          },
        );

        assert.equal(
          state.geminiCalls,

          1,
        );

        assert.equal(
          state.databaseCalls,

          0,
        );
      },
    );
  },
);

// =====================================
// Test 20: Empty Domain Classification
// =====================================

test(
  "Empty domain classification blocks generation",

  async () => {
    await withMocks(
      [
        {
          text: "",

          finishReason: "STOP",
        },
      ],

      async (state) => {
        await assert.rejects(
          () =>
            AIService.chat({
              message:
                "How do I recycle paper?",
            }),

          {
            statusCode: 502,
          },
        );

        assert.equal(
          state.geminiCalls,

          1,
        );

        assert.equal(
          state.databaseCalls,

          0,
        );
      },
    );
  },
);

