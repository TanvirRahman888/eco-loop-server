import {
  authClient,
} from "../config/authDb.js";

import {
  getOperatorConfig,
} from "../config/operator.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import {
  ProvisionAccountService,
} from "../services/provisionAccount.service.js";

// =====================================
// Initialize Operator
// =====================================

const initOperator = async (): Promise<void> => {
  try {
    const operatorConfig = getOperatorConfig();

    await authClient.connect();

    console.log("MongoDB connected successfully");

    console.log(
      "\nInitializing EcoLoop operator...\n"
    );

    const operator =
      await ProvisionAccountService.provisionAccount({
        name: operatorConfig.name,

        email: operatorConfig.email,

        password: operatorConfig.password,

        role: USER_ROLES.OPERATOR,
      });

    if (operator.created) {
      console.log(
        "✓ Operator account created successfully"
      );
    } else {
      console.log(
        "✓ Operator account already exists"
      );
    }

    console.log("\nOperator information:\n");

    console.log({
      userId: operator.userId,

      name: operator.name,

      email: operator.email,

      role: operator.role,
    });

    console.log(
      "\nOperator initialization completed!"
    );
  } catch (error: unknown) {
    console.error(
      "Operator initialization failed:",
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

void initOperator();