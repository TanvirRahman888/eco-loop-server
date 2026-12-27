
import express from "express";

import type { Application } from "express";

import cors from "cors";

import helmet from "helmet";

import morgan from "morgan";

import cookieParser from "cookie-parser";

import { toNodeHandler } from "better-auth/node";

import config from "./config/env.js";

import { auth } from "./lib/auth.js";

import router from "./routes/index.js";

import { gatewayPaymentRoutes } from "./routes/payment.routes.js";

import notFound from "./middlewares/notFound.js";

import errorHandler from "./middlewares/errorHandler.js";

import ensureDatabaseReady from "./middlewares/ensureDatabaseReady.js";

import { ApiRateLimit } from "./middlewares/apiRateLimit.js";

const app: Application = express();

// =====================================
// Security Middleware
// =====================================

app.disable("x-powered-by");

app.use(helmet());

// =====================================
// CORS Configuration
// =====================================

app.use(
  cors({
    origin: config.clientUrl,

    credentials: true,

    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],

    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// =====================================
// Safe Request Logging
// =====================================

// Do not log request URLs, query strings,
// headers, cookies, referrers or bodies.

app.use(morgan(":method :status :response-time ms"));

// =====================================
// Application Request Rate Limiting
// =====================================

app.use(
  "/api/auth",

  ApiRateLimit.authentication,
);

app.use(
  "/api/health",

  ApiRateLimit.health,
);

// =====================================
// Vercel Database Initialization
// =====================================

if (process.env.VERCEL === "1") {
  app.use(
    "/api",

    ensureDatabaseReady,
  );
}

// =====================================
// Better Auth Routes
// =====================================

// Must be registered before body parsers.

app.all(
  "/api/auth/*splat",

  toNodeHandler(auth),
);

// =====================================
// Gateway Payment Callback Routes
// =====================================

// Register before global body parsers.
//
// These routes use dedicated rate limiters
// and restricted callback body parsers.

app.use(
  "/api/payments",

  gatewayPaymentRoutes,
);

// =====================================
// Global Body Parsers
// =====================================

app.use(
  express.json({
    limit: "1mb",
  }),
);

app.use(
  express.urlencoded({
    extended: true,

    limit: "1mb",
  }),
);

// =====================================
// Cookie Parser
// =====================================

app.use(cookieParser());

// =====================================
// Root Route
// =====================================

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,

    message: "Welcome to EcoLoop API",

    version: "1.0.0",
  });
});

// =====================================
// Application API Routes
// =====================================

app.use(
  "/api",

  ApiRateLimit.general,

  router,
);

// =====================================
// Not Found Middleware
// =====================================

app.use(notFound);

// =====================================
// Global Error Handler
// =====================================

app.use(errorHandler);

// =====================================
// Export Express Application
// =====================================

export default app;
