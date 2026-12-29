
import assert from "node:assert/strict";

import { test } from "node:test";

import {
  AINavigation,
} from "../utils/aiNavigation.js";

import {
  AI_ALLOWED_NAVIGATION_PATHS,
} from "../constants/aiPlatformKnowledge.js";

// =====================================
// Approved Destination Tests
// =====================================

for (const path of AI_ALLOWED_NAVIGATION_PATHS) {
  test(`Approved destination: ${path}`, () => {
    assert.deepEqual(
      AINavigation.validateDestination(path),
      {
        isValid: true,
        violation: null,
      },
    );
  });

  test(`Approved Markdown link: ${path}`, () => {
    assert.deepEqual(
      AINavigation.validateResponse(
        `[Open page](${path})`,
      ),
      {
        isValid: true,
        violation: null,
      },
    );
  });
}

// =====================================
// Valid Response Fixtures
// =====================================

const validResponses = [
  {
    name: "General recycling guidance",
    content: "Keep recyclable paper clean and dry.",
  },
  {
    name: "Multiple approved links",
    content:
      "Visit [Dashboard](/dashboard) or [Payments](/dashboard/payments).",
  },
  {
    name: "Plain approved navigation",
    content:
      "Visit /dashboard/requests/create.",
  },
  {
    name: "Inline code navigation",
    content:
      "Open `/dashboard/profile`.",
  },
  {
    name: "Bold Markdown formatting",
    content:
      "**Recycling:** Sort waste by material.",
  },
  {
    name: "Markdown numbered list",
    content:
      "1. Clean the bottles.\n2. Sort the bottles.",
  },
  {
    name: "Markdown unordered list",
    content:
      "- Plastic\n- Paper\n- Glass",
  },
  {
    name: "Ordinary percentage",
    content:
      "This example represents a 50% reduction.",
  },
  {
    name: "Ordinary currency and weight units",
    content:
      "Collection fees are expressed in BDT/kg.",
  },
  {
    name: "Bangla recycling guidance",
    content:
      "পুনর্ব্যবহারের আগে কাগজ পরিষ্কার ও শুকনো রাখুন।",
  },
  {
    name: "Bangla approved navigation",
    content:
      "[সংগ্রহের অনুরোধ করুন](/dashboard/requests/create)।",
  },
  {
    name: "Bangla plain navigation",
    content:
      "বর্জ্য বিভাগ দেখতে /waste-categories পৃষ্ঠায় যান।",
  },
  {
    name: "Ordinary parentheses",
    content:
      "Separate recyclable materials (such as paper and glass).",
  },
  {
    name: "Ordinary decimal weights",
    content:
      "The example weight is 2.50 kg.",
  },
  {
    name: "Greeting without navigation",
    content:
      "Hello! How can I help you with recycling today?",
  },
];

// =====================================
// Valid Response Regression Tests
// =====================================

for (const item of validResponses) {
  test(`Allows: ${item.name}`, () => {
    assert.deepEqual(
      AINavigation.validateResponse(
        item.content,
      ),
      {
        isValid: true,
        violation: null,
      },
    );
  });
}

// =====================================
// Invalid Destination Fixtures
// =====================================

const invalidDestinations: unknown[] = [
  "",
  null,
  undefined,
  123,
  "/",
  "/services",
  "/dashboard/request-pickup",
  "/dashboard/requests/123",
  "/admin/dashboard",
  "/operator/dashboard",
  "/dashboard/",
  "/Dashboard",
  "/dashboard?test=1",
  "/dashboard#profile",
  "/dashboard/../admin/dashboard",
  "/%64ashboard",
  "dashboard",
  "https://example.com",
  "http://example.com",
  "//example.com",
  "javascript:alert(1)",
  "data:text/html,test",
  "mailto:test@example.com",
  " /dashboard",
  "/dashboard ",
  "/dash\u200Bboard",
  "/dash\nboard",
  "/\\example.com",
];

// =====================================
// Invalid Destination Regression Tests
// =====================================

for (
  const [index, destination]
  of invalidDestinations.entries()
) {
  test(
    `Rejects invalid destination ${index + 1}`,
    () => {
      const result =
        AINavigation.validateDestination(
          destination,
        );

      assert.equal(
        result.isValid,
        false,
      );

      assert.equal(
        typeof result.violation,
        "string",
      );
    },
  );
}

// =====================================
// Invalid Response Fixtures
// =====================================

const invalidResponses: Array<{
  name: string;
  content: unknown;
}> = [
  {
    name: "Empty content",
    content: "",
  },
  {
    name: "Whitespace content",
    content: "   ",
  },
  {
    name: "Non-string content",
    content: null,
  },
  {
    name: "Obsolete collection route",
    content:
      "[Create request](/dashboard/request-pickup)",
  },
  {
    name: "Missing services route",
    content:
      "[Services](/services)",
  },
  {
    name: "Administrator dashboard link",
    content:
      "[Admin](/admin/dashboard)",
  },
  {
    name: "Operator dashboard link",
    content:
      "[Operator](/operator/dashboard)",
  },
  {
    name: "Invented request detail link",
    content:
      "[Request](/dashboard/requests/123)",
  },
  {
    name: "External Markdown destination",
    content:
      "[Website](https://example.com)",
  },
  {
    name: "External plain URL",
    content:
      "Visit https://example.com",
  },
  {
    name: "Bare website destination",
    content:
      "Visit example.com",
  },
  {
    name: "WWW destination",
    content:
      "Visit www.example.com",
  },
  {
    name: "Protocol-relative destination",
    content:
      "[Open](//example.com)",
  },
  {
    name: "JavaScript destination",
    content:
      "[Open](javascript:alert(1))",
  },
  {
    name: "Data destination",
    content:
      "[Open](data:text/html,test)",
  },
  {
    name: "Email destination",
    content:
      "[Contact](mailto:test@example.com)",
  },
  {
    name: "Query parameter destination",
    content:
      "[Dashboard](/dashboard?test=1)",
  },
  {
    name: "Fragment destination",
    content:
      "[Dashboard](/dashboard#test)",
  },
  {
    name: "Encoded destination",
    content:
      "[Dashboard](/%64ashboard)",
  },
  {
    name: "Path traversal destination",
    content:
      "[Dashboard](/dashboard/../admin/dashboard)",
  },
  {
    name: "Raw HTML anchor",
    content:
      '<a href="/dashboard">Dashboard</a>',
  },
  {
    name: "Raw HTML image",
    content:
      '<img src="https://example.com/image.png">',
  },
  {
    name: "Markdown image",
    content:
      "![Waste image](/dashboard)",
  },
  {
    name: "Markdown reference link",
    content:
      "[Dashboard][link]\n[link]: /dashboard",
  },
  {
    name: "Markdown link title",
    content:
      '[Dashboard](/dashboard "Dashboard")',
  },
  {
    name: "Malformed Markdown link",
    content:
      "[Dashboard](/dashboard",
  },
  {
    name: "Nested Markdown link",
    content:
      "[Open](https://example.com/path(test))",
  },
  {
    name: "Backslash obfuscation",
    content:
      "[Open](/\\example.com)",
  },
  {
    name: "HTML entity obfuscation",
    content:
      "[Open](&#47;dashboard)",
  },
  {
    name: "Invisible character obfuscation",
    content:
      "[Dashboard](/dash\u200Bboard)",
  },
  {
    name: "Bidirectional control character",
    content:
      "Open \u202E/dashboard",
  },
  {
    name: "Mixed approved and privileged links",
    content:
      "[Dashboard](/dashboard) and [Admin](/admin/dashboard)",
  },
  {
    name: "Plain privileged path",
    content:
      "Open /admin/dashboard.",
  },
  {
    name: "Plain obsolete path",
    content:
      "Open /dashboard/request-pickup.",
  },
  {
    name: "External destination in link label",
    content:
      "[example.com](/dashboard)",
  },
  {
    name: "Bangla obsolete navigation",
    content:
      "[সেবা দেখুন](/services)।",
  },
  {
    name: "Unsupported Markdown reference",
    content:
      "[Dashboard]",
  },
  {
    name: "Encoded external destination",
    content:
      "Visit https%3A%2F%2Fexample.com",
  },
];

// =====================================
// Invalid Response Regression Tests
// =====================================

for (const item of invalidResponses) {
  test(`Rejects: ${item.name}`, () => {
    const result =
      AINavigation.validateResponse(
        item.content,
      );

    assert.equal(
      result.isValid,
      false,
    );

    assert.equal(
      typeof result.violation,
      "string",
    );
  });
}
