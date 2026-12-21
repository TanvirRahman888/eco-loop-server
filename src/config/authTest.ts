import config from "./env.js";

interface IAuthTestConfig {
  baseUrl: string;
  origin: string;
  password: string;
  timeout: number;
}

export const getAuthTestConfig =
  (): IAuthTestConfig => {
    if (config.nodeEnv !== "development") {
      throw new Error(
        "Authentication integration tests are only allowed in development mode"
      );
    }

    const serverUrl = new URL(config.serverUrl);

    const allowedHosts = [
      "localhost",
      "127.0.0.1",
      "[::1]",
    ];

    if (!allowedHosts.includes(serverUrl.hostname)) {
      throw new Error(
        "Authentication tests must target a local backend"
      );
    }

    return {
      baseUrl: config.serverUrl.replace(/\/+$/, ""),

      origin: config.clientUrl,

      password: "EcoLoopIntegrationTest@2026",

      timeout: 15000,
    };
  };