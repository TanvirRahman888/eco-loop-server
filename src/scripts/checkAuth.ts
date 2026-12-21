import assert from "node:assert/strict";

import {
  AuthTestClient,
} from "../testing/authTestClient.js";

import {
  TestRunner,
} from "../testing/testRunner.js";

import type {
  ITestApiResponse,
} from "../interfaces/authTest.interface.js";

// =====================================
// Authentication Integration Tests
// =====================================

const checkAuth = async (): Promise<void> => {
  const runner = new TestRunner();

  const client = new AuthTestClient();

  console.log(
    "\nStarting EcoLoop authentication integration tests...\n"
  );

  // =====================================
  // Test 1: Unauthenticated Session
  // =====================================

  await runner.run(
    "Unauthenticated session returns null",

    async () => {
      const response = await client.request(
        "/api/auth/get-session",
        {
          useCookies: false,
        }
      );

      assert.equal(response.status, 200);

      assert.equal(response.data, null);
    }
  );

  // =====================================
  // Test 2: Missing Authorization Header
  // =====================================

  await runner.run(
    "Protected route rejects missing JWT",

    async () => {
      const response =
        await client.request<ITestApiResponse>(
          "/api/users/me",
          {
            useCookies: false,
          }
        );

      assert.equal(response.status, 401);

      assert.equal(response.data.success, false);
    }
  );

  // =====================================
  // Test 3: Invalid JWT
  // =====================================

  await runner.run(
    "Protected route rejects invalid JWT",

    async () => {
      const response =
        await client.request<ITestApiResponse>(
          "/api/users/me",
          {
            token: "invalid.jwt.token",

            useCookies: false,
          }
        );

      assert.equal(response.status, 401);

      assert.equal(response.data.success, false);
    }
  );

  // =====================================
  // Test 4: Malformed Authorization Header
  // =====================================

  await runner.run(
    "Protected route rejects malformed authorization header",

    async () => {
      const response =
        await client.request<ITestApiResponse>(
          "/api/users/me",
          {
            useCookies: false,

            headers: {
              Authorization: "Basic invalid-token",
            },
          }
        );

      assert.equal(response.status, 401);

      assert.equal(response.data.success, false);
    }
  );

  // =====================================
  // Test 5: Unauthenticated Token Request
  // =====================================

  await runner.run(
    "JWT endpoint rejects unauthenticated request",

    async () => {
      const response = await client.request(
        "/api/auth/token",
        {
          useCookies: false,
        }
      );

      assert.equal(response.status, 401);
    }
  );

  // =====================================
  // Test 6: Public JWKS Endpoint
  // =====================================

  await runner.run(
    "JWKS endpoint returns public signing keys",

    async () => {
      const response = await client.request<{
        keys: Record<string, unknown>[];
      }>("/api/auth/jwks", {
        useCookies: false,
      });

      assert.equal(response.status, 200);

      assert.ok(
        Array.isArray(response.data.keys)
      );

      assert.ok(
        response.data.keys.length > 0
      );

      for (const key of response.data.keys) {
        assert.equal(key.kty, "OKP");

        assert.equal(key.crv, "Ed25519");

        assert.equal(
          Object.hasOwn(key, "d"),
          false,
          "JWKS must not expose private signing keys"
        );
      }
    }
  );

  // =====================================
  // Final Summary
  // =====================================

  runner.summary();
};

checkAuth().catch((error: unknown) => {
  console.error(
    "Authentication integration tests failed:",
    error instanceof Error
      ? error.message
      : "Unknown error"
  );

  process.exitCode = 1;
});