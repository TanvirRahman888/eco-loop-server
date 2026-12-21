import { Router } from "express";
import mongoose from "mongoose";
import sendResponse from "../utils/sendResponse.js";
import userRoutes from "./user.routes.js";

const router = Router();

router.get("/health", (req, res) => {
  const isConnected =
    mongoose.connection.readyState === 1;

  return sendResponse(res, {
    statusCode: isConnected ? 200 : 503,
    success: isConnected,
    message: isConnected
      ? "EcoCycle API is running successfully"
      : "Database is unavailable",

    data: {
      server: "running",
      database: isConnected
        ? "connected"
        : "disconnected",

      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use("/users", userRoutes);

export default router;