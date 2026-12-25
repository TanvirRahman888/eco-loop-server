
import { randomBytes } from "node:crypto";

// =====================================
// Transaction ID Configuration
// =====================================

const TRANSACTION_ID_PREFIX = "ECO-";

const TRANSACTION_ID_RANDOM_BYTES = 12;

// =====================================
// Generate Unique Payment Transaction ID
// =====================================

export const generateTransactionId =
  (): string => {
    const randomPart = randomBytes(
      TRANSACTION_ID_RANDOM_BYTES
    ).toString("hex");

    return (
      `${TRANSACTION_ID_PREFIX}${randomPart}`
    );
  };
