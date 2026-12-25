
import dotenv from "dotenv";

dotenv.config();

// =====================================
// Environment Configuration Interface
// =====================================

interface EnvironmentConfig {
  port: number;
  nodeEnv: string;
  clientUrl: string;
  serverUrl: string;
  mongodbUri: string;
  dbName: string;

  // Better Auth
  betterAuthSecret: string;
  betterAuthUrl: string;

  // Google OAuth
  googleClientId: string;
  googleClientSecret: string;

  // SSLCOMMERZ
  sslcommerzStoreId: string;
  sslcommerzStorePassword: string;
  sslcommerzIsLive: boolean;
  sslcommerzCallbackBaseUrl: string;
}

// =====================================
// Required Environment Variable
// =====================================

const getRequiredEnv = (key: string): string => {
  const value = process.env[key];

  if (!value || !value.trim()) {
    throw new Error(
      `Missing required environment variable: ${key}`
    );
  }

  return value;
};

// =====================================
// Boolean Environment Variable
// =====================================

const getBooleanEnv = (key: string): boolean => {
  const value = getRequiredEnv(key)
    .trim()
    .toLowerCase();

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new Error(
    `Invalid boolean environment variable: ${key}. Expected true or false`
  );
};

// =====================================
// URL Environment Variable
// =====================================

const getUrlEnv = (key: string): string => {
  const value = getRequiredEnv(key).trim();

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(value);
  } catch {
    throw new Error(
      `Invalid URL environment variable: ${key}`
    );
  }

  if (
    parsedUrl.protocol !== "http:" &&
    parsedUrl.protocol !== "https:"
  ) {
    throw new Error(
      `Invalid URL protocol for environment variable: ${key}`
    );
  }

  if (
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error(
      `Invalid base URL environment variable: ${key}`
    );
  }

  return parsedUrl.href.replace(/\/+$/, "");
};

// =====================================
// Server Port Validation
// =====================================

const port = Number(process.env.PORT ?? 5000);

if (
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535
) {
  throw new Error(
    "Invalid PORT environment variable"
  );
}

// =====================================
// Environment Configuration
// =====================================

const config: EnvironmentConfig = {
  port,

  nodeEnv: process.env.NODE_ENV || "development",

  clientUrl: getRequiredEnv("CLIENT_URL"),

  serverUrl: getRequiredEnv("SERVER_URL"),

  mongodbUri: getRequiredEnv("MONGODB_URI"),

  dbName: getRequiredEnv("DB_NAME"),

  // Better Auth
  betterAuthSecret: getRequiredEnv(
    "BETTER_AUTH_SECRET"
  ),

  betterAuthUrl: getRequiredEnv(
    "BETTER_AUTH_URL"
  ),

  // Google OAuth
  googleClientId: getRequiredEnv(
    "GOOGLE_CLIENT_ID"
  ),

  googleClientSecret: getRequiredEnv(
    "GOOGLE_CLIENT_SECRET"
  ),

  // SSLCOMMERZ
  sslcommerzStoreId: getRequiredEnv(
    "SSLCOMMERZ_STORE_ID"
  ),

  sslcommerzStorePassword: getRequiredEnv(
    "SSLCOMMERZ_STORE_PASSWORD"
  ),

  sslcommerzIsLive: getBooleanEnv(
    "SSLCOMMERZ_IS_LIVE"
  ),

  sslcommerzCallbackBaseUrl: getUrlEnv(
    "SSLCOMMERZ_CALLBACK_BASE_URL"
  ),
};

// =====================================
// Live Payment Configuration Validation
// =====================================

if (
  config.sslcommerzIsLive &&
  !config.sslcommerzCallbackBaseUrl.startsWith(
    "https://"
  )
) {
  throw new Error(
    "SSLCOMMERZ live mode requires an HTTPS callback base URL"
  );
}

export default config;
