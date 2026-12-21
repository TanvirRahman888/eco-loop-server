import {
  authClient,
  authDb,
} from "../config/authDb.js";

import {
  USER_ROLES,
  ACCOUNT_STATUS,
} from "../constants/roles.js";

const migrateAuthUsers = async (): Promise<void> => {
  try {
    await authClient.connect();

    console.log("MongoDB connected successfully");

    const users = authDb.collection("user");

    console.log(
      "\nMigrating existing authentication users...\n"
    );

    // Assign default role only when missing
    const roleResult = await users.updateMany(
      {
        role: {
          $exists: false,
        },
      },
      {
        $set: {
          role: USER_ROLES.CUSTOMER,
        },
      }
    );

    console.log(
      `✓ User roles updated: ${roleResult.modifiedCount}`
    );

    // Assign default account status only when missing
    const statusResult = await users.updateMany(
      {
        accountStatus: {
          $exists: false,
        },
      },
      {
        $set: {
          accountStatus: ACCOUNT_STATUS.ACTIVE,
        },
      }
    );

    console.log(
      `✓ Account statuses updated: ${statusResult.modifiedCount}`
    );

    console.log(
      "\nUser migration completed successfully!"
    );
  } catch (error: unknown) {
    console.error("User migration failed:", error);

    process.exitCode = 1;
  } finally {
    await authClient.close();

    console.log("MongoDB connection closed");
  }
};

void migrateAuthUsers();