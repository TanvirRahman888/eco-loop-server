
import type { z } from "zod";

import type {
  ISSLCommerzValidationResult,
} from "../interfaces/sslcommerz.interface.js";

import {
  SSLCommerzValidation,
} from "../validations/sslcommerz.validation.js";

import {
  CollectionFee,
} from "./collectionFee.js";

import AppError from "./AppError.js";

// =====================================
// Validated Gateway Transaction Type
// =====================================

type GatewayTransactionData = z.infer<
  typeof SSLCommerzValidation.transactionDataSchema
>;

// =====================================
// Successful Gateway Statuses
// =====================================

const SUCCESSFUL_GATEWAY_STATUSES =
  new Set([
    "VALID",
    "VALIDATED",
  ]);

// =====================================
// Normalize Optional String
// =====================================

const normalizeString = (
  value: string | null | undefined
): string | null => {
  const normalized =
    value?.trim();

  return normalized || null;
};

// =====================================
// Normalize Gateway Amount
// =====================================

const normalizeAmount = (
  value: string | number | null | undefined
): number | null => {
  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  const amount =
    typeof value === "string"
      ? Number(value)
      : value;

  try {
    return CollectionFee.toMinorUnits(
      amount
    );
  } catch {
    throw new AppError(
      502,
      "Payment gateway returned an invalid transaction amount"
    );
  }
};

// =====================================
// Normalize Gateway Risk Level
// =====================================

const normalizeRiskLevel = (
  value: string | number | null | undefined
): string | null => {
  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  return normalizeString(
    String(value)
  );
};

// =====================================
// Check Successful Gateway Status
// =====================================

export const isSuccessfulGatewayStatus = (
  status: string
): boolean => {
  return SUCCESSFUL_GATEWAY_STATUSES.has(
    status
  );
};

// =====================================
// Normalize Gateway Transaction
// =====================================

export const normalizeSSLCommerzTransaction = (
  data: GatewayTransactionData
): ISSLCommerzValidationResult => {
  const result: ISSLCommerzValidationResult = {
    gatewayStatus:
      data.status,

    transactionId:
      normalizeString(data.tran_id),

    validationId:
      normalizeString(data.val_id),

    amountInMinorUnits:
      normalizeAmount(data.amount),

    currency:
      normalizeString(data.currency),

    bankTransactionId:
      normalizeString(data.bank_tran_id),

    paymentMethod:
      normalizeString(data.card_type),

    transactionDate:
      normalizeString(data.tran_date),

    riskLevel:
      normalizeRiskLevel(data.risk_level),

    riskTitle:
      normalizeString(data.risk_title),
  };

  // =====================================
  // Validate Successful Transaction Data
  // =====================================

  if (
    isSuccessfulGatewayStatus(
      result.gatewayStatus
    )
  ) {
    if (
      !result.transactionId ||
      !result.validationId ||
      result.amountInMinorUnits === null ||
      result.amountInMinorUnits <= 0 ||
      !result.currency ||
      result.riskLevel === null
    ) {
      throw new AppError(
        502,
        "Payment gateway returned incomplete successful transaction information"
      );
    }
  }

  return result;
};
