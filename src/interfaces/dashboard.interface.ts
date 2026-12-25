import type {
  RequestStatus,
  PaymentStatus,
  ProcessingStatus,
} from "../constants/statuses.js";

import type {
  UserRole,
  AccountStatus,
} from "../constants/roles.js";

// =====================================
// Dashboard Access Scope
// =====================================

export type DashboardScope =
  | {
      role: "admin";
    }
  | {
      role: "operator";
      userId: string;
    }
  | {
      role: "customer";
      userId: string;
    };

// =====================================
// Request Status Breakdown
// =====================================

export type IRequestStatusBreakdown =
  Record<RequestStatus, number>;

// =====================================
// Collection Request Statistics
// =====================================

export interface IRequestDashboardStats {
  totalRequests: number;

  activeRequests: number;

  completedRequests: number;

  rejectedRequests: number;

  cancelledRequests: number;

  awaitingPaymentRequests: number;

  pendingRecyclingRequests: number;

  pendingCompletionRequests: number;

  statusBreakdown: IRequestStatusBreakdown;
}

// =====================================
// Environmental Impact Statistics
// =====================================

export interface IEnvironmentalDashboardStats {
  totalCollectedWeight: number;

  totalRecyclableWeight: number;

  totalNonRecyclableWeight: number;

  totalProcessedWeight: number;

  recyclingRate: number;

  weightUnit: "kg";
}

// =====================================
// Financial Statistics
// =====================================

export interface IFinancialDashboardStats {
  currency: "BDT";

  successfulPayments: number;

  totalPaidAmount: number;

  totalPaidAmountInMinorUnits: number;
}

// =====================================
// User Account Statistics
// =====================================

export interface IUserDashboardStats {
  totalUsers: number;

  roleBreakdown: Record<UserRole, number>;

  accountStatusBreakdown:
    Record<AccountStatus, number>;

  unknownRoleUsers: number;

  unknownAccountStatusUsers: number;
}

// =====================================
// Resource Statistics
// =====================================

export interface IResourceDashboardStats {
  total: number;

  active: number;

  inactive: number;
}

// =====================================
// Recent Collection Request
// =====================================

export interface IRecentDashboardRequest {
  _id: string;

  requestNumber: string;

  status: RequestStatus;

  paymentStatus: PaymentStatus;

  processingStatus: ProcessingStatus;

  estimatedWeight: number;

  actualWeight: number | null;

  estimatedFee: number;

  finalFee: number | null;

  createdAt: Date;

  updatedAt: Date;

  completedAt: Date | null;
}

// =====================================
// Common Dashboard Response
// =====================================

export interface IBaseDashboardResponse {
  generatedAt: Date;

  requests: IRequestDashboardStats;

  environmentalImpact:
    IEnvironmentalDashboardStats;

  recentRequests: IRecentDashboardRequest[];
}

// =====================================
// Administrator Dashboard Response
// =====================================

export interface IAdminDashboardResponse
  extends IBaseDashboardResponse {
  role: "admin";

  users: IUserDashboardStats;

  financial: IFinancialDashboardStats;

  resources: {
    wasteCategories: IResourceDashboardStats;

    serviceAreas: IResourceDashboardStats;

    recyclingCenters: IResourceDashboardStats;
  };
}

// =====================================
// Operator Dashboard Response
// =====================================

export interface IOperatorDashboardResponse
  extends IBaseDashboardResponse {
  role: "operator";

  assignments: {
    totalAssignedRequests: number;

    pendingPickups: number;

    scheduledPickups: number;

    collectedRequests: number;

    pendingPayments: number;

    pendingRecycling: number;

    pendingCompletion: number;

    completedRequests: number;
  };

  unreadNotifications: number;
}

// =====================================
// Customer Dashboard Response
// =====================================

export interface ICustomerDashboardResponse
  extends IBaseDashboardResponse {
  role: "customer";

  financial: IFinancialDashboardStats;

  unreadNotifications: number;
}

// =====================================
// Combined Dashboard Response
// =====================================

export type DashboardResponse =
  | IAdminDashboardResponse
  | IOperatorDashboardResponse
  | ICustomerDashboardResponse;