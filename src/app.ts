import express from "express";
import type { Application } from "express";

import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import config from "./config/env.js";
import router from "./routes/index.js";

import notFound from "./middlewares/notFound.js";
import errorHandler from "./middlewares/errorHandler.js";

const app: Application = express();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: config.clientUrl,

    credentials: true,

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],
  })
);

// Request logging
app.use(
  morgan(
    config.nodeEnv === "development"
      ? "dev"
      : "combined"
  )
);

// Better Auth routes will be registered here later.

// Body parsers
app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

// Cookie parser
app.use(cookieParser());

// Root route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to EcoCycle API",
    version: "1.0.0",
  });
});

// API routes
app.use("/api", router);

// Not found middleware
app.use(notFound);

// Global error handler
app.use(errorHandler);

export default app;