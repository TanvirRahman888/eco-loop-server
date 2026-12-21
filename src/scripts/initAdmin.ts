import {
  authClient,
} from "../config/authDb.js";

import {
  getAdminConfig,
} from "../config/admin.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import {
  ProvisionAccountService,
} from "../services/provisionAccount.service.js";

const initAdmin = async (): Promise<void> => {
  try {
    const adminConfig = getAdminConfig();

    await authClient.connect();

    console.log("MongoDB connected successfully");

    console.log(
      "\nInitializing EcoLoop administrator...\n"
    );

    const admin =
      await ProvisionAccountService.provisionAccount({
        name: adminConfig.name,
        email: adminConfig.email,
        password: adminConfig.password,
        role: USER_ROLES.ADMIN,
      });

    if (admin.created) {
      console.log(
        "✓ Administrator account created successfully"
      );
    } else {
      console.log(
        "✓ Administrator account already exists"
      );
    }

    console.log("\nAdministrator information:\n");

    console.log({
      userId: admin.userId,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    });

    console.log(
      "\nAdministrator initialization completed!"
    );
  } catch (error: unknown) {
    console.error(
      "Administrator initialization failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    process.exitCode = 1;
  } finally {
    await authClient.close();

    console.log("MongoDB connection closed");
  }
};

void initAdmin();