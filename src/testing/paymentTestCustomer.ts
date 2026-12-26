import mongoose from "mongoose";

import config from "../config/env.js";

import {
  USER_ROLES,
  ACCOUNT_STATUS,
} from "../constants/roles.js";

import {
  getDatabase,
} from "../config/db.js";

import {
  TEST_DATABASES,
} from "./testDatabase.js";

// =====================================
// Payment Test Customer Document
// =====================================

interface IPaymentTestCustomer {
  _id: string;

  name: string;

  email: string;

  emailVerified: boolean;

  role: string;

  accountStatus: string;

  accountRevision: number;

  sessionGeneration: number;

  createdAt: Date;

  updatedAt: Date;
}

// =====================================
// Verify Isolated Payment Database
// =====================================

const getTestUsers = () => {
  if (
    config.nodeEnv !== "development" ||
    config.sslcommerzIsLive ||
    mongoose.connection.readyState !== 1 ||
    mongoose.connection.name !==
      TEST_DATABASES.PAYMENT ||
    mongoose.connection.name.toLowerCase() ===
      config.dbName.toLowerCase()
  ) {
    throw new Error(
      "Payment test customer operation refused"
    );
  }

  return getDatabase()
    .collection<IPaymentTestCustomer>("user");
};

// =====================================
// Validate Test Customer ID
// =====================================

const validateCustomerId = (
  customerId: string
): void => {
  if (
    !/^payment-integration-test-[a-f0-9-]{36}$/i.test(
      customerId
    )
  ) {
    throw new Error(
      "Invalid payment test customer ID"
    );
  }
};

// =====================================
// Create Payment Test Customer
// =====================================

export const createPaymentTestCustomer =
  async (
    customerId: string
  ): Promise<void> => {
    validateCustomerId(customerId);

    const users = getTestUsers();

    const now = new Date();

    await users.insertOne({
      _id: customerId,

      name: "Payment Test Customer",

      email: `${customerId}@example.com`,

      emailVerified: true,

      role: USER_ROLES.CUSTOMER,

      accountStatus: ACCOUNT_STATUS.ACTIVE,

      accountRevision: 0,

      sessionGeneration: 0,

      createdAt: now,

      updatedAt: now,
    });

    console.log(
      "[PASS] Payment test customer created"
    );
  };

// =====================================
// Remove Payment Test Customer
// =====================================

export const removePaymentTestCustomer =
  async (
    customerId: string
  ): Promise<void> => {
    validateCustomerId(customerId);

    const users = getTestUsers();

    await users.deleteOne({
      _id: customerId,

      email: `${customerId}@example.com`,
    });

    const remaining = await users.countDocuments({
      _id: customerId,
    });

    if (remaining !== 0) {
      throw new Error(
        "Payment test customer cleanup failed"
      );
    }

    console.log(
      "[PASS] Payment test customer cleanup verified"
    );
  };