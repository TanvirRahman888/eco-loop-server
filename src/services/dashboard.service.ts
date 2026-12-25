import {
  authDb,
} from "../config/authDb.js";

import {
  WasteCategory,
  ServiceArea,
  RecyclingCenter,
} from "../models/index.js";

import {
  USER_ROLES,
  USER_ROLE_VALUES,
  ACCOUNT_STATUS,
  ACCOUNT_STATUS_VALUES,
} from "../constants/roles.js";

import type {
  UserRole,
  AccountStatus,
} from "../constants/roles.js";

import type {
  IAuthenticatedUser,
} from "../interfaces/auth.interface.js";

import {
  REQUEST_STATUS,
} from "../constants/statuses.js";

import {
  NotificationService,
} from "./notification.service.js";

import type {
  DashboardScope,
  IUserDashboardStats,
  IResourceDashboardStats,
  IAdminDashboardResponse,
  IOperatorDashboardResponse,
  ICustomerDashboardResponse,
} from "../interfaces/dashboard.interface.js";

import type {
  DashboardQuery,
} from "../validations/dashboard.validation.js";

import {
  DashboardAggregationService,
} from "./dashboardAggregation.service.js";

import AppError from "../utils/AppError.js";

// =====================================
// User Aggregation Result
// =====================================

interface IUserAccountAggregation {
  _id: {
    role: unknown;

    accountStatus: unknown;
  };

  count: number;
}

// =====================================
// Validate Dashboard Access
// =====================================

const validateDashboardAccess = (
  user: IAuthenticatedUser,

  requiredRole: UserRole
): void => {
  if (
    !user ||
    typeof user.userId !== "string" ||
    user.userId.trim().length === 0
  ) {
    throw new AppError(
      401,
      "Authentication required"
    );
  }

  if (
    user.accountStatus !==
    ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(
      403,
      "Inactive accounts cannot access dashboards"
    );
  }

  if (
    user.role !== requiredRole
  ) {
    throw new AppError(
      403,
      "Dashboard access is not permitted"
    );
  }
};

// =====================================
// Validate Known User Role
// =====================================

const isKnownUserRole = (
  role: unknown
): role is UserRole => {
  return USER_ROLE_VALUES.some(
    (value) => value === role
  );
};

// =====================================
// Validate Known Account Status
// =====================================

const isKnownAccountStatus = (
  status: unknown
): status is AccountStatus => {
  return ACCOUNT_STATUS_VALUES.some(
    (value) => value === status
  );
};

// =====================================
// Get Platform User Statistics
// =====================================

const getUserDashboardStats =
  async (): Promise<IUserDashboardStats> => {
    const users =
      authDb.collection("user");

    const results =
      await users
        .aggregate<IUserAccountAggregation>(
          [
            {
              $group: {
                _id: {
                  role: "$role",

                  accountStatus:
                    "$accountStatus",
                },

                count: {
                  $sum: 1,
                },
              },
            },
          ],

          {
            maxTimeMS: 10000,
          }
        )
        .toArray();

    const stats: IUserDashboardStats = {
      totalUsers: 0,

      roleBreakdown: {
        [USER_ROLES.ADMIN]: 0,

        [USER_ROLES.OPERATOR]: 0,

        [USER_ROLES.CUSTOMER]: 0,
      },

      accountStatusBreakdown: {
        [ACCOUNT_STATUS.ACTIVE]: 0,

        [ACCOUNT_STATUS.INACTIVE]: 0,
      },

      unknownRoleUsers: 0,

      unknownAccountStatusUsers: 0,
    };

    for (const entry of results) {
      const {
        role,

        accountStatus,
      } = entry._id;

      stats.totalUsers +=
        entry.count;

      if (isKnownUserRole(role)) {
        stats.roleBreakdown[role] +=
          entry.count;
      } else {
        stats.unknownRoleUsers +=
          entry.count;
      }

      if (
        isKnownAccountStatus(
          accountStatus
        )
      ) {
        stats.accountStatusBreakdown[
          accountStatus
        ] += entry.count;
      } else {
        stats.unknownAccountStatusUsers +=
          entry.count;
      }
    }

    return stats;
  };

// =====================================
// Build Resource Statistics
// =====================================

const buildResourceStats = (
  active: number,

  inactive: number
): IResourceDashboardStats => {
  return {
    total: active + inactive,

    active,

    inactive,
  };
};

// =====================================
// Get Platform Resource Statistics
// =====================================

const getResourceDashboardStats =
  async (): Promise<
    IAdminDashboardResponse["resources"]
  > => {
    const [
      activeWasteCategories,

      inactiveWasteCategories,

      activeServiceAreas,

      inactiveServiceAreas,

      activeRecyclingCenters,

      inactiveRecyclingCenters,
    ] = await Promise.all([
      WasteCategory
        .countDocuments({
          isActive: true,
        })
        .maxTimeMS(10000)
        .exec(),

      WasteCategory
        .countDocuments({
          isActive: false,
        })
        .maxTimeMS(10000)
        .exec(),

      ServiceArea
        .countDocuments({
          isActive: true,
        })
        .maxTimeMS(10000)
        .exec(),

      ServiceArea
        .countDocuments({
          isActive: false,
        })
        .maxTimeMS(10000)
        .exec(),

      RecyclingCenter
        .countDocuments({
          isActive: true,
        })
        .maxTimeMS(10000)
        .exec(),

      RecyclingCenter
        .countDocuments({
          isActive: false,
        })
        .maxTimeMS(10000)
        .exec(),
    ]);

    return {
      wasteCategories:
        buildResourceStats(
          activeWasteCategories,

          inactiveWasteCategories
        ),

      serviceAreas:
        buildResourceStats(
          activeServiceAreas,

          inactiveServiceAreas
        ),

      recyclingCenters:
        buildResourceStats(
          activeRecyclingCenters,

          inactiveRecyclingCenters
        ),
    };
  };

// =====================================
// Get Administrator Dashboard
// =====================================

const getAdminDashboard = async (
  user: IAuthenticatedUser,

  query: DashboardQuery
): Promise<IAdminDashboardResponse> => {
  validateDashboardAccess(
    user,

    USER_ROLES.ADMIN
  );

  const scope: DashboardScope = {
    role: USER_ROLES.ADMIN,
  };

  const [
    requestDashboard,

    financial,

    users,

    resources,

    recentRequests,
  ] = await Promise.all([
    DashboardAggregationService
      .getRequestDashboardStats(scope),

    DashboardAggregationService
      .getFinancialStats(scope),

    getUserDashboardStats(),

    getResourceDashboardStats(),

    DashboardAggregationService
      .getRecentRequests(
        scope,

        query.recentLimit
      ),
  ]);

  return {
    role: USER_ROLES.ADMIN,

    generatedAt: new Date(),

    requests:
      requestDashboard.requests,

    environmentalImpact:
      requestDashboard.environmentalImpact,

    financial,

    users,

    resources,

    recentRequests,
  };
};

// =====================================
// Get Operator Dashboard
// =====================================

const getOperatorDashboard = async (
  user: IAuthenticatedUser,

  query: DashboardQuery
): Promise<IOperatorDashboardResponse> => {
  // =====================================
  // Validate Operator Access
  // =====================================

  validateDashboardAccess(
    user,

    USER_ROLES.OPERATOR
  );

  // =====================================
  // Build Personal Operator Scope
  // =====================================

  const scope: DashboardScope = {
    role: USER_ROLES.OPERATOR,

    userId: user.userId,
  };

  // =====================================
  // Retrieve Dashboard Statistics
  // =====================================

  const [
    requestDashboard,

    recentRequests,

    notificationStats,
  ] = await Promise.all([
    DashboardAggregationService
      .getRequestDashboardStats(scope),

    DashboardAggregationService
      .getRecentRequests(
        scope,

        query.recentLimit
      ),

    NotificationService
      .getUnreadCount(user.userId),
  ]);

  // =====================================
  // Extract Request Statistics
  // =====================================

  const {
    requests,

    environmentalImpact,
  } = requestDashboard;

  const {
    statusBreakdown,
  } = requests;

  // =====================================
  // Build Operator Dashboard Response
  // =====================================

  return {
    role: USER_ROLES.OPERATOR,

    generatedAt: new Date(),

    requests,

    assignments: {
      totalAssignedRequests:
        requests.totalRequests,

      pendingPickups:
        statusBreakdown[
          REQUEST_STATUS.APPROVED
        ],

      scheduledPickups:
        statusBreakdown[
          REQUEST_STATUS.SCHEDULED
        ],

      collectedRequests:
        statusBreakdown[
          REQUEST_STATUS.COLLECTED
        ],

      pendingPayments:
        requests.awaitingPaymentRequests,

      pendingRecycling:
        requests.pendingRecyclingRequests,

      pendingCompletion:
        requests.pendingCompletionRequests,

      completedRequests:
        requests.completedRequests,
    },

    environmentalImpact,

    unreadNotifications:
      notificationStats.unreadCount,

    recentRequests,
  };
};

// =====================================
// Get Operator Dashboard
// =====================================




// =====================================
// Get Customer Dashboard
// =====================================

const getCustomerDashboard = async (
  user: IAuthenticatedUser,

  query: DashboardQuery
): Promise<ICustomerDashboardResponse> => {
  // =====================================
  // Validate Customer Access
  // =====================================

  validateDashboardAccess(
    user,

    USER_ROLES.CUSTOMER
  );

  // =====================================
  // Build Personal Customer Scope
  // =====================================

  const scope: DashboardScope = {
    role: USER_ROLES.CUSTOMER,

    userId: user.userId,
  };

  // =====================================
  // Retrieve Dashboard Statistics
  // =====================================

  const [
    requestDashboard,

    financial,

    recentRequests,

    notificationStats,
  ] = await Promise.all([
    DashboardAggregationService
      .getRequestDashboardStats(scope),

    DashboardAggregationService
      .getFinancialStats(scope),

    DashboardAggregationService
      .getRecentRequests(
        scope,

        query.recentLimit
      ),

    NotificationService
      .getUnreadCount(user.userId),
  ]);

  // =====================================
  // Build Customer Dashboard Response
  // =====================================

  return {
    role: USER_ROLES.CUSTOMER,

    generatedAt: new Date(),

    requests:
      requestDashboard.requests,

    environmentalImpact:
      requestDashboard.environmentalImpact,

    financial,

    unreadNotifications:
      notificationStats.unreadCount,

    recentRequests,
  };
};


// =====================================
// Export Dashboard Service
// =====================================

export const DashboardService = {
  // Administrator Dashboard

  getAdminDashboard,

  // Operator Dashboard

  getOperatorDashboard,

  // Customer Dashboard

  getCustomerDashboard,
};