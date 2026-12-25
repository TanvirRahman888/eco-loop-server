import mongoose from "mongoose";

// =====================================
// Resolve Authentication Database IDs
// =====================================

export const getDatabaseIds = (
  userId: string
) => {
  if (
    /^[a-fA-F0-9]{24}$/.test(userId)
  ) {
    return [
      userId,

      new mongoose.mongo.ObjectId(userId),
    ];
  }

  return [userId];
};