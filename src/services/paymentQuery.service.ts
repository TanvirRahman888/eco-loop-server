
import { Types } from "mongoose";

import Payment from "../models/Payment.js";

import type {
  IPayment,
  ICustomerPaymentResponse,
  IAdminPaymentResponse,
  ICustomerPaymentListResult,
  IAdminPaymentListResult,
} from "../interfaces/payment.interface.js";

import type {
  IPaginationMeta,
} from "../interfaces/response.interface.js";

import type {
  CustomerPaymentQuery,
  AdminPaymentQuery,
} from "../validations/payment.validation.js";

import {
  PaymentResponse,
} from "../utils/paymentResponse.js";

import AppError from "../utils/AppError.js";

// =====================================
// Payment Query Filter
// =====================================

type PaymentQueryFilter = {
  _id?: Types.ObjectId;

  customerId?: string;

  requestId?: Types.ObjectId;

  status?: IPayment["status"];

  isVerified?: boolean;

  createdAt?: {
    $gte?: Date;
    $lt?: Date;
  };

  $or?: Array<{
    requestNumber?: RegExp;
    transactionId?: RegExp;
  }>;
};

// =====================================
// Payment Sort Options
// =====================================

type PaymentSortOptions = Record<
  string,
  1 | -1
>;

// =====================================
// Admin Payment Sort Field Mapping
// =====================================

const SORT_FIELD_MAP: Record<
  AdminPaymentQuery["sortBy"],
  string
> = {
  createdAt: "createdAt",

  updatedAt: "updatedAt",

  paidAt: "paidAt",

  amount: "amountInMinorUnits",

  requestNumber: "requestNumber",

  status: "status",
};

// =====================================
// Bangladesh Timezone Configuration
// =====================================

// Bangladesh currently uses UTC+06:00.

const DHAKA_UTC_OFFSET = "+06:00";

const MILLISECONDS_PER_DAY =
  24 * 60 * 60 * 1000;

// =====================================
// Convert Validated MongoDB ObjectId
// =====================================

const toObjectId = (
  value: string
): Types.ObjectId => {
  if (!/^[a-fA-F0-9]{24}$/.test(value)) {
    throw new AppError(
      400,
      "Invalid resource ID"
    );
  }

  return new Types.ObjectId(value);
};

// =====================================
// Escape Regular Expression Characters
// =====================================

const escapeRegex = (
  value: string
): string => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

// =====================================
// Build Payment Search Expression
// =====================================

const buildSearchRegex = (
  searchTerm: string
): RegExp => {
  return new RegExp(
    escapeRegex(searchTerm),
    "i"
  );
};

// =====================================
// Convert Bangladesh Calendar Date
// to UTC Start of Day
// =====================================

const getDhakaDayStart = (
  date: string
): Date => {
  const dayStart = new Date(
    `${date}T00:00:00.000${DHAKA_UTC_OFFSET}`
  );

  if (
    Number.isNaN(dayStart.getTime())
  ) {
    throw new AppError(
      400,
      "Invalid payment filter date"
    );
  }

  return dayStart;
};

// =====================================
// Get Exclusive End Date Boundary
// =====================================

const getDhakaNextDayStart = (
  date: string
): Date => {
  const dayStart =
    getDhakaDayStart(date);

  return new Date(
    dayStart.getTime() +
      MILLISECONDS_PER_DAY
  );
};

// =====================================
// Build Payment Date Range
// =====================================

const buildDateRange = (
  startDate?: string,

  endDate?: string
): PaymentQueryFilter["createdAt"] => {
  if (!startDate && !endDate) {
    return undefined;
  }

  const dateRange: {
    $gte?: Date;
    $lt?: Date;
  } = {};

  if (startDate) {
    dateRange.$gte =
      getDhakaDayStart(startDate);
  }

  if (endDate) {
    dateRange.$lt =
      getDhakaNextDayStart(endDate);
  }

  return dateRange;
};

// =====================================
// Build Pagination Metadata
// =====================================

const buildPaginationMeta = (
  page: number,

  limit: number,

  total: number
): IPaginationMeta => {
  return {
    page,

    limit,

    total,

    totalPages:
      Math.ceil(total / limit),
  };
};

// =====================================
// Build Payment Sort Options
// =====================================

const buildSortOptions = (
  sortBy: AdminPaymentQuery["sortBy"],

  sortOrder: "asc" | "desc"
): PaymentSortOptions => {
  const sortDirection: 1 | -1 =
    sortOrder === "asc" ? 1 : -1;

  return {
    [SORT_FIELD_MAP[sortBy]]:
      sortDirection,

    _id: 1,
  };
};

// =====================================
// Build Customer Payment Filter
// =====================================

const buildCustomerPaymentFilter = (
  customerId: string,

  query: CustomerPaymentQuery
): PaymentQueryFilter => {
  // Customer ownership is mandatory.
  // Never accept ownership from query
  // parameters.

  const filter: PaymentQueryFilter = {
    customerId,
  };

  if (query.status) {
    filter.status =
      query.status;
  }

  if (query.requestId) {
    filter.requestId =
      toObjectId(query.requestId);
  }

  return filter;
};

// =====================================
// Build Admin Payment Filter
// =====================================

const buildAdminPaymentFilter = (
  query: AdminPaymentQuery
): PaymentQueryFilter => {
  const filter: PaymentQueryFilter = {};

  // =====================================
  // Filter by Payment Status
  // =====================================

  if (query.status) {
    filter.status =
      query.status;
  }

  // =====================================
  // Filter by Customer
  // =====================================

  if (query.customerId) {
    filter.customerId =
      query.customerId;
  }

  // =====================================
  // Filter by Collection Request
  // =====================================

  if (query.requestId) {
    filter.requestId =
      toObjectId(query.requestId);
  }

  // =====================================
  // Filter by Verification Status
  // =====================================

  if (
    query.isVerified !== undefined
  ) {
    filter.isVerified =
      query.isVerified;
  }

  // =====================================
  // Filter by Payment Creation Date
  // =====================================

  const dateRange =
    buildDateRange(
      query.startDate,
      query.endDate
    );

  if (dateRange) {
    filter.createdAt =
      dateRange;
  }

  // =====================================
  // Search by Request or Transaction
  // =====================================

  if (query.searchTerm) {
    const searchRegex =
      buildSearchRegex(
        query.searchTerm
      );

    filter.$or = [
      {
        requestNumber:
          searchRegex,
      },

      {
        transactionId:
          searchRegex,
      },
    ];
  }

  return filter;
};

// =====================================
// CUSTOMER PAYMENT QUERY SERVICES
// =====================================

// =====================================
// Customer: Get Own Payment History
// =====================================

const getCustomerPayments = async (
  customerId: string,

  query: CustomerPaymentQuery
): Promise<ICustomerPaymentListResult> => {
  const {
    page,

    limit,

    sortOrder,
  } = query;

  const filter =
    buildCustomerPaymentFilter(
      customerId,
      query
    );

  const skip =
    (page - 1) * limit;

  const sortOptions =
    buildSortOptions(
      "createdAt",
      sortOrder
    );

  // =====================================
  // Retrieve Payments and Total Count
  // =====================================

  const [
    payments,

    total,
  ] = await Promise.all([
    Payment
      .find(filter)
      .select(
        PaymentResponse.customerProjection
      )
      .sort(sortOptions)
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),

    Payment
      .countDocuments(filter)
      .exec(),
  ]);

  // =====================================
  // Map Customer Payment Responses
  // =====================================

  const data =
    payments.map(
      PaymentResponse.toCustomerResponse
    );

  const meta =
    buildPaginationMeta(
      page,
      limit,
      total
    );

  return {
    data,

    meta,
  };
};

// =====================================
// Customer: Get Own Payment Details
// =====================================

const getCustomerPaymentById = async (
  customerId: string,

  paymentId: string
): Promise<ICustomerPaymentResponse> => {
  const payment =
    await Payment
      .findOne({
        _id:
          toObjectId(paymentId),

        customerId,
      })
      .select(
        PaymentResponse.customerProjection
      )
      .lean()
      .exec();

  if (!payment) {
    throw new AppError(
      404,
      "Payment not found"
    );
  }

  return PaymentResponse
    .toCustomerResponse(payment);
};

// =====================================
// ADMIN PAYMENT QUERY SERVICES
// =====================================

// =====================================
// Admin: Get All Payments
// =====================================

const getAdminPayments = async (
  query: AdminPaymentQuery
): Promise<IAdminPaymentListResult> => {
  const {
    page,

    limit,

    sortBy,

    sortOrder,
  } = query;

  const filter =
    buildAdminPaymentFilter(
      query
    );

  const skip =
    (page - 1) * limit;

  const sortOptions =
    buildSortOptions(
      sortBy,
      sortOrder
    );

  // =====================================
  // Retrieve Payments and Total Count
  // =====================================

  const [
    payments,

    total,
  ] = await Promise.all([
    Payment
      .find(filter)
      .select(
        PaymentResponse.adminProjection
      )
      .sort(sortOptions)
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),

    Payment
      .countDocuments(filter)
      .exec(),
  ]);

  // =====================================
  // Map Admin Payment Responses
  // =====================================

  const data =
    payments.map(
      PaymentResponse.toAdminResponse
    );

  const meta =
    buildPaginationMeta(
      page,
      limit,
      total
    );

  return {
    data,

    meta,
  };
};

// =====================================
// Admin: Get Payment Details
// =====================================

const getAdminPaymentById = async (
  paymentId: string
): Promise<IAdminPaymentResponse> => {
  const payment =
    await Payment
      .findOne({
        _id:
          toObjectId(paymentId),
      })
      .select(
        PaymentResponse.adminProjection
      )
      .lean()
      .exec();

  if (!payment) {
    throw new AppError(
      404,
      "Payment not found"
    );
  }

  return PaymentResponse
    .toAdminResponse(payment);
};

// =====================================
// Export Payment Query Service
// =====================================

export const PaymentQueryService = {
  getCustomerPayments,

  getCustomerPaymentById,

  getAdminPayments,

  getAdminPaymentById,
};
