
import mongoose from "mongoose";

import assert from "node:assert/strict";

import { randomUUID } from "node:crypto";

import connectDB from "../config/db.js";

import {
  Notification,
} from "../models/index.js";

import {
  NOTIFICATION_TYPE,
} from "../constants/statuses.js";

// =====================================
// Unique Test Identifiers
// =====================================

const testId = randomUUID();

const testUserId =
  `transaction-test-${testId}`;

// =====================================
// Transaction Testing Function
// =====================================

const checkTransactions =
  async (): Promise<void> => {
    try {
      await connectDB();

      await Notification.init();

      console.log(
        "\nStarting MongoDB transaction tests...\n"
      );

      // =====================================
      // Test 1: Transaction Commit
      // =====================================

      const commitSession =
        await mongoose.startSession();

      try {
        await commitSession.withTransaction(
          async () => {
            await Notification.create(
              [
                {
                  userId: testUserId,

                  type: NOTIFICATION_TYPE.GENERAL,

                  title: "Transaction Commit Test 1",

                  message:
                    "Temporary transaction test document",
                },

                {
                  userId: testUserId,

                  type: NOTIFICATION_TYPE.GENERAL,

                  title: "Transaction Commit Test 2",

                  message:
                    "Temporary transaction test document",
                },
              ],

              {
                session: commitSession,
                ordered: true,
              }
            );
          }
        );
      } finally {
        await commitSession.endSession();
      }

      const committedCount =
        await Notification.countDocuments({
          userId: testUserId,
        });

      assert.equal(committedCount, 2);

      console.log(
        "✓ Transaction committed successfully"
      );

      console.log(
        "✓ Both transaction documents persisted"
      );

      // =====================================
      // Test 2: Transaction Rollback
      // =====================================

      const rollbackSession =
        await mongoose.startSession();

      try {
        await assert.rejects(
          () =>
            rollbackSession.withTransaction(
              async () => {
                await Notification.create(
                  [
                    {
                      userId: testUserId,

                      type:
                        NOTIFICATION_TYPE.GENERAL,

                      title:
                        "Transaction Rollback Test",

                      message:
                        "This document must not persist",
                    },
                  ],

                  {
                    session: rollbackSession,
                  }
                );

                throw new Error(
                  "Intentional transaction rollback"
                );
              }
            ),

          /Intentional transaction rollback/
        );
      } finally {
        await rollbackSession.endSession();
      }

      const rolledBackCount =
        await Notification.countDocuments({
          userId: testUserId,

          title: "Transaction Rollback Test",
        });

      assert.equal(rolledBackCount, 0);

      console.log(
        "✓ Failed transaction rolled back successfully"
      );

      console.log(
        "✓ Rolled-back document was not persisted"
      );

      // =====================================
      // Test 3: Existing Data Preservation
      // =====================================

      const finalCount =
        await Notification.countDocuments({
          userId: testUserId,
        });

      assert.equal(finalCount, 2);

      console.log(
        "✓ Previously committed documents preserved"
      );

      // =====================================
      // Final Result
      // =====================================

      console.log(
        "\n====================================="
      );

      console.log(
        "✓ MongoDB transaction commit verified"
      );

      console.log(
        "✓ MongoDB transaction rollback verified"
      );

      console.log(
        "✓ Committed data preservation verified"
      );

      console.log(
        "====================================="
      );

      console.log(
        "\nAll MongoDB transaction tests passed!"
      );
    } catch (error: unknown) {
      console.error(
        "\nMongoDB transaction test failed:",
        error
      );

      process.exitCode = 1;
    } finally {
      try {
        if (
          mongoose.connection.readyState === 1
        ) {
          const cleanupResult =
            await Notification.deleteMany({
              userId: testUserId,
            });

          console.log(
            "\nTemporary documents removed:",
            cleanupResult.deletedCount
          );

          const remainingCount =
            await Notification.countDocuments({
              userId: testUserId,
            });

          assert.equal(remainingCount, 0);

          console.log(
            "✓ Transaction test data cleanup verified"
          );
        }
      } catch (cleanupError: unknown) {
        console.error(
          "Transaction test cleanup failed:",
          cleanupError
        );

        console.error(
          "Test user ID:",
          testUserId
        );

        process.exitCode = 1;
      } finally {
        await mongoose.disconnect();

        console.log(
          "MongoDB connection closed"
        );
      }
    }
  };

void checkTransactions();
