import dotenv from "dotenv";

dotenv.config();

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
}

const getRequiredEnv = (key: string): string => {
  const value = process.env[key];

  if (!value) {
    throw new Error(
      `Missing required environment variable: ${key}`
    );
  }

  return value;
};

const port = Number(process.env.PORT ?? 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Invalid PORT environment variable");
}

const config: EnvironmentConfig = {
  port,

  nodeEnv: process.env.NODE_ENV || "development",

  clientUrl: getRequiredEnv("CLIENT_URL"),

  serverUrl: getRequiredEnv("SERVER_URL"),

  mongodbUri: getRequiredEnv("MONGODB_URI"),

  dbName: getRequiredEnv("DB_NAME"),

  // Better Auth
  betterAuthSecret: getRequiredEnv("BETTER_AUTH_SECRET"),

  betterAuthUrl: getRequiredEnv("BETTER_AUTH_URL"),
};

export default config;