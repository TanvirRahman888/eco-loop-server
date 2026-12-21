import {
  verifyJwt,
} from "../utils/verifyJwt.js";

const checkJwt = async (): Promise<void> => {
  try {
    const token = process.env.TEST_JWT;

    if (!token) {
      throw new Error(
        "TEST_JWT environment variable is required"
      );
    }

    console.log("\nChecking EcoLoop JWT...\n");

    const payload = await verifyJwt(token);

    console.log("✓ JWT signature verified");
    console.log("✓ JWT issuer verified");
    console.log("✓ JWT audience verified");
    console.log("✓ JWT expiration verified");
    console.log("✓ JWT custom claims verified");

    console.log("\nVerified JWT claims:\n");

    console.log({
      role: payload.role,

      accountStatus: payload.accountStatus,

      issuer: payload.iss,

      audience: payload.aud,

      issuedAt: new Date(
        payload.iat * 1000
      ).toISOString(),

      expiresAt: new Date(
        payload.exp * 1000
      ).toISOString(),
    });

    console.log(
      "\nAll JWT verification checks passed!"
    );
  } catch (error: unknown) {
    console.error(
      "JWT verification failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    process.exitCode = 1;
  }
};

void checkJwt();