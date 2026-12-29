import dotenv from "dotenv";

dotenv.config();

// =====================================
// Supported Runtime Environments
// =====================================

const NODE_ENV_VALUES = ["development", "test", "production"] as const;

type NodeEnvironment = (typeof NODE_ENV_VALUES)[number];

const AUTH_COOKIE_SAME_SITE_VALUES = ["lax", "none"] as const;

type AuthCookieSameSite = (typeof AUTH_COOKIE_SAME_SITE_VALUES)[number];

// =====================================
// Environment Configuration Interface
// =====================================

interface EnvironmentConfig {
  port: number;
  nodeEnv: NodeEnvironment;
  isProduction: boolean;

  clientUrl: string;
  serverUrl: string;

  mongodbUri: string;
  dbName: string;

  // Better Auth
  betterAuthSecret: string;
  betterAuthUrl: string;
  authCookieSameSite: AuthCookieSameSite;

  // Google OAuth
  googleClientId: string;
  googleClientSecret: string;

  // SSLCOMMERZ
  sslcommerzStoreId: string;
  sslcommerzStorePassword: string;
  sslcommerzIsLive: boolean;
  sslcommerzCallbackBaseUrl: string;

    // Gemini AI
  geminiEnabled: boolean;
  geminiApiKey: string | null;
  geminiModel: string;
  geminiTimeoutMs: number;
}

// =====================================
// Required Environment Variable
// =====================================

const getRequiredEnv = (key: string): string => {
  const value = process.env[key];

  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

// =====================================
// Runtime Environment Validation
// =====================================

const getNodeEnvironment = (): NodeEnvironment => {
  const value = process.env.NODE_ENV ?? "development";

  if (!NODE_ENV_VALUES.includes(value as NodeEnvironment)) {
    throw new Error(
      "Invalid NODE_ENV. Expected development, test or production",
    );
  }

  return value as NodeEnvironment;
};

// =====================================
// Server Port Validation
// =====================================

const getPort = (): number => {
  const value = process.env.PORT ?? "5000";

  if (!/^\d+$/.test(value)) {
    throw new Error("Invalid PORT environment variable");
  }

  const port = Number(value);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be between 1 and 65535");
  }

  return port;
};

// =====================================
// Boolean Environment Variable
// =====================================

const getBooleanEnv = (key: string): boolean => {
  const value = getRequiredEnv(key).trim().toLowerCase();

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new Error(
    `Invalid boolean environment variable: ${key}. Expected true or false`,
  );
};

// =====================================
// Base URL Validation
// =====================================

const getUrlEnv = (key: string): string => {
  const value = getRequiredEnv(key).trim();

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(value);
  } catch {
    throw new Error(`Invalid URL environment variable: ${key}`);
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error(`Invalid URL protocol for environment variable: ${key}`);
  }

  if (
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.search ||
    parsedUrl.hash ||
    parsedUrl.pathname !== "/"
  ) {
    throw new Error(
      `Expected an origin URL without credentials, path, query or fragment: ${key}`,
    );
  }

  return parsedUrl.origin;
};

// =====================================
// MongoDB URI Validation
// =====================================

const getMongoDbUri = (): string => {
  const value = getRequiredEnv("MONGODB_URI").trim();

  if (!value.startsWith("mongodb://") && !value.startsWith("mongodb+srv://")) {
    throw new Error("Invalid MONGODB_URI protocol");
  }

  return value;
};

// =====================================
// Database Name Validation
// =====================================

const getDatabaseName = (): string => {
  const value = getRequiredEnv("DB_NAME").trim();

  if (!/^[a-zA-Z0-9_-]{1,63}$/.test(value)) {
    throw new Error("Invalid DB_NAME environment variable");
  }

  const reservedNames = ["admin", "local", "config"];

  if (reservedNames.includes(value.toLowerCase())) {
    throw new Error("DB_NAME cannot be a reserved MongoDB database");
  }

  return value;
};

// =====================================
// Better Auth Secret Validation
// =====================================

const getBetterAuthSecret = (): string => {
  const value = getRequiredEnv("BETTER_AUTH_SECRET");

  if (value.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters");
  }

  if (value !== value.trim()) {
    throw new Error("BETTER_AUTH_SECRET cannot contain surrounding whitespace");
  }

  return value;
};

// =====================================
// Authentication Cookie Policy
// =====================================

const getAuthCookieSameSite = (): AuthCookieSameSite => {
  const value = (process.env.AUTH_COOKIE_SAME_SITE ?? "lax")
    .trim()
    .toLowerCase();

  if (!AUTH_COOKIE_SAME_SITE_VALUES.includes(value as AuthCookieSameSite)) {
    throw new Error("AUTH_COOKIE_SAME_SITE must be lax or none");
  }

  return value as AuthCookieSameSite;
};


// =====================================
// Gemini Feature Configuration
// =====================================

const getGeminiEnabled = (): boolean => {
  const value = (
    process.env.GEMINI_ENABLED ?? "false"
  )
    .trim()
    .toLowerCase();

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new Error(
    "GEMINI_ENABLED must be true or false",
  );
};

// =====================================
// Gemini API Key Validation
// =====================================

const getGeminiApiKey = (
  enabled: boolean,
): string | null => {
  if (!enabled) {
    return null;
  }

  const value = getRequiredEnv(
    "GEMINI_API_KEY",
  ).trim();

  if (
    value.length < 20 ||
    /[\s]/.test(value) ||
    /^(your_|replace_|example_|placeholder)/i.test(value)
  ) {
    throw new Error(
      "Invalid GEMINI_API_KEY configuration",
    );
  }

  return value;
};

// =====================================
// Gemini Model Validation
// =====================================

const getGeminiModel = (): string => {
  const value = (
    process.env.GEMINI_MODEL ??
    "gemini-3.5-flash-lite"
  ).trim();

  if (
    !/^gemini-[a-zA-Z0-9.-]{1,100}$/.test(value)
  ) {
    throw new Error(
      "Invalid GEMINI_MODEL configuration",
    );
  }

  return value;
};

// =====================================
// Gemini Request Timeout Validation
// =====================================

const getGeminiTimeoutMs = (): number => {
  const value = (
    process.env.GEMINI_TIMEOUT_MS ??
    "15000"
  ).trim();

  if (!/^\d+$/.test(value)) {
    throw new Error(
      "Invalid GEMINI_TIMEOUT_MS configuration",
    );
  }

  const timeout = Number(value);

  if (
    !Number.isSafeInteger(timeout) ||
    timeout < 1000 ||
    timeout > 60000
  ) {
    throw new Error(
      "GEMINI_TIMEOUT_MS must be between 1000 and 60000",
    );
  }

  return timeout;
};


// =====================================
// Runtime Configuration
// =====================================

const nodeEnv = getNodeEnvironment();

const geminiEnabled = getGeminiEnabled();

const config: EnvironmentConfig = {
  port: getPort(),

  nodeEnv,

  isProduction: nodeEnv === "production",

  clientUrl: getUrlEnv("CLIENT_URL"),

  serverUrl: getUrlEnv("SERVER_URL"),

  mongodbUri: getMongoDbUri(),

  dbName: getDatabaseName(),

  // Better Auth
  betterAuthSecret: getBetterAuthSecret(),

  betterAuthUrl: getUrlEnv("BETTER_AUTH_URL"),

  authCookieSameSite: getAuthCookieSameSite(),

  // Google OAuth
  googleClientId: getRequiredEnv("GOOGLE_CLIENT_ID").trim(),

  googleClientSecret: getRequiredEnv("GOOGLE_CLIENT_SECRET"),

  // SSLCOMMERZ
  sslcommerzStoreId: getRequiredEnv("SSLCOMMERZ_STORE_ID").trim(),

  sslcommerzStorePassword: getRequiredEnv("SSLCOMMERZ_STORE_PASSWORD"),

  sslcommerzIsLive: getBooleanEnv("SSLCOMMERZ_IS_LIVE"),

  sslcommerzCallbackBaseUrl: getUrlEnv("SSLCOMMERZ_CALLBACK_BASE_URL"),

    // Gemini AI
  geminiEnabled,

  geminiApiKey: getGeminiApiKey(
    geminiEnabled,
  ),

  geminiModel: getGeminiModel(),

  geminiTimeoutMs: getGeminiTimeoutMs(),
};

// =====================================
// Production HTTPS Validation
// =====================================

if (config.isProduction) {
  const requiredHttpsUrls = [
    ["CLIENT_URL", config.clientUrl],

    ["SERVER_URL", config.serverUrl],

    ["BETTER_AUTH_URL", config.betterAuthUrl],

    ["SSLCOMMERZ_CALLBACK_BASE_URL", config.sslcommerzCallbackBaseUrl],
  ] as const;

  for (const [key, value] of requiredHttpsUrls) {
    if (!value.startsWith("https://")) {
      throw new Error(`${key} must use HTTPS in production`);
    }
  }
}

// =====================================
// Live Payment Configuration Validation
// =====================================

if (
  config.sslcommerzIsLive &&
  !config.sslcommerzCallbackBaseUrl.startsWith("https://")
) {
  throw new Error("SSLCOMMERZ live mode requires an HTTPS callback base URL");
}

// =====================================
// Authentication Cookie Security
// =====================================

if (config.authCookieSameSite === "none" && !config.isProduction) {
  throw new Error(
    "AUTH_COOKIE_SAME_SITE=none requires production secure cookies",
  );
}

// =====================================
// Prevent Runtime Configuration Mutation
// =====================================

export default Object.freeze(config);
