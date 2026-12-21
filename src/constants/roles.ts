export const USER_ROLES = {
  ADMIN: "admin",
  OPERATOR: "operator",
  CUSTOMER: "customer",
} as const;

export type UserRole =
  (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const USER_ROLE_VALUES =
  Object.values(USER_ROLES);

// Account status
export const ACCOUNT_STATUS = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
} as const;

export type AccountStatus =
  (typeof ACCOUNT_STATUS)[keyof typeof ACCOUNT_STATUS];

export const ACCOUNT_STATUS_VALUES =
  Object.values(ACCOUNT_STATUS);