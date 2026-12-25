import mongoose from "mongoose";

import type {
  ClientSession,
} from "mongoose";

// =====================================
// Execute Database Transaction
// =====================================

export const withTransaction = async <T>(
  operation: (
    session: ClientSession
  ) => Promise<T>
): Promise<T> => {
  const session =
    await mongoose.startSession();

  try {
    return await session.withTransaction(
      async () => {
        return operation(session);
      }
    );
  } finally {
    await session.endSession();
  }
};