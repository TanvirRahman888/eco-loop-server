import {
  REQUEST_STATUS,
  REQUEST_STATUS_VALUES,
} from "../constants/statuses.js";

import {
  USER_ROLES,
} from "../constants/roles.js";

import type {
  DashboardScope,
  IRequestStatusBreakdown,
  IEnvironmentalDashboardStats,
} from "../interfaces/dashboard.interface.js";

import AppError from "./AppError.js";

// =====================================
// Dashboard Collection Request Filter
// =====================================

type DashboardRequestFilter = {
  customerId?: string;

  operatorId?: string;
};

// =====================================
// Validate Dashboard User Identity
// =====================================

const validateUserId = (
  userId: string
): void => {
  if (
    typeof userId !== "string" ||
    userId.trim().length === 0
  ) {
    throw new AppError(
      401,
      "Authenticated user identity is required"
    );
  }
};

// =====================================
// Build Role-Based Request Filter
// =====================================

const buildRequestFilter = (
  scope: DashboardScope
): DashboardRequestFilter => {
  switch (scope.role) {
    case USER_ROLES.ADMIN:
      return {};

    case USER_ROLES.OPERATOR:
      validateUserId(scope.userId);

      return {
        operatorId: scope.userId,
      };

    case USER_ROLES.CUSTOMER:
      validateUserId(scope.userId);

      return {
        customerId: scope.userId,
      };

    default:
      throw new AppError(
        403,
        "Dashboard access is not permitted"
      );
  }
};

// =====================================
// Initialize Request Status Breakdown
// =====================================

const createEmptyStatusBreakdown =
  (): IRequestStatusBreakdown => ({
    [REQUEST_STATUS.REQUESTED]: 0,

    [REQUEST_STATUS.APPROVED]: 0,

    [REQUEST_STATUS.REJECTED]: 0,

    [REQUEST_STATUS.SCHEDULED]: 0,

    [REQUEST_STATUS.COLLECTED]: 0,

    [REQUEST_STATUS.AWAITING_PAYMENT]: 0,

    [REQUEST_STATUS.PAID]: 0,

    [REQUEST_STATUS.COMPLETED]: 0,

    [REQUEST_STATUS.CANCELLED]: 0,
  });

// =====================================
// Calculate Total Request Count
// =====================================

const calculateTotalRequests = (
  breakdown: IRequestStatusBreakdown
): number => {
  return REQUEST_STATUS_VALUES.reduce(
    (total, status) =>
      total + breakdown[status],

    0
  );
};

// =====================================
// Calculate Active Request Count
// =====================================

const calculateActiveRequests = (
  breakdown: IRequestStatusBreakdown
): number => {
  return (
    breakdown[REQUEST_STATUS.REQUESTED] +

    breakdown[REQUEST_STATUS.APPROVED] +

    breakdown[REQUEST_STATUS.SCHEDULED] +

    breakdown[REQUEST_STATUS.COLLECTED] +

    breakdown[REQUEST_STATUS.AWAITING_PAYMENT] +

    breakdown[REQUEST_STATUS.PAID]
  );
};

// =====================================
// Validate Aggregated Numeric Value
// =====================================

const validateNonNegativeNumber = (
  value: number
): void => {
  if (
    !Number.isFinite(value) ||
    value < 0
  ) {
    throw new AppError(
      500,
      "Invalid dashboard aggregation result"
    );
  }
};

// =====================================
// Round Dashboard Decimal Values
// =====================================

const roundToTwoDecimals = (
  value: number
): number => {
  validateNonNegativeNumber(value);

  return Math.round(
    (value + Number.EPSILON) * 100
  ) / 100;
};

// =====================================
// Convert Payment Minor Units
// =====================================

const fromMinorUnits = (
  amountInMinorUnits: number
): number => {
  if (
    !Number.isSafeInteger(amountInMinorUnits) ||
    amountInMinorUnits < 0
  ) {
    throw new AppError(
      500,
      "Invalid dashboard payment total"
    );
  }

  return amountInMinorUnits / 100;
};

// =====================================
// Calculate Environmental Impact
// =====================================

// =====================================
// Calculate Environmental Impact
// =====================================

const buildEnvironmentalStats = (
  collectedWeight: number,

  recyclableWeight: number,

  nonRecyclableWeight: number
): IEnvironmentalDashboardStats => {
  validateNonNegativeNumber(
    collectedWeight
  );

  validateNonNegativeNumber(
    recyclableWeight
  );

  validateNonNegativeNumber(
    nonRecyclableWeight
  );

  const normalizedCollectedWeight =
    roundToTwoDecimals(
      collectedWeight
    );

  const normalizedRecyclableWeight =
    roundToTwoDecimals(
      recyclableWeight
    );

  const normalizedNonRecyclableWeight =
    roundToTwoDecimals(
      nonRecyclableWeight
    );

  const totalProcessedWeight =
    roundToTwoDecimals(
      normalizedRecyclableWeight +
      normalizedNonRecyclableWeight
    );

  // Processed waste must not exceed
  // the actual collected waste.

  if (
    totalProcessedWeight >
    normalizedCollectedWeight
  ) {
    throw new AppError(
      500,

      "Inconsistent environmental dashboard statistics"
    );
  }

  const recyclingRate =
    totalProcessedWeight > 0
      ? (
          normalizedRecyclableWeight /
          totalProcessedWeight
        ) * 100
      : 0;

  return {
    totalCollectedWeight:
      normalizedCollectedWeight,

    totalRecyclableWeight:
      normalizedRecyclableWeight,

    totalNonRecyclableWeight:
      normalizedNonRecyclableWeight,

    totalProcessedWeight,

    recyclingRate:
      roundToTwoDecimals(
        recyclingRate
      ),

    weightUnit: "kg",
  };
};


// =====================================
// Export Dashboard Utility
// =====================================

export const DashboardUtils = {
  buildRequestFilter,

  createEmptyStatusBreakdown,

  calculateTotalRequests,

  calculateActiveRequests,

  roundToTwoDecimals,

  fromMinorUnits,

  buildEnvironmentalStats,
};