import type {
  PipelineStage,
} from "mongoose";

import {
  CollectionRequest,
  Payment,
} from "../models/index.js";

import {
  REQUEST_STATUS,
  REQUEST_STATUS_VALUES,
  PAYMENT_STATUS,
  PROCESSING_STATUS,
} from "../constants/statuses.js";

import {
  PAYMENT_ATTEMPT_STATUS,
  PAYMENT_CURRENCY,
} from "../constants/payment.js";

import type {
  RequestStatus,
} from "../constants/statuses.js";

import type {
  DashboardScope,
  IRequestDashboardStats,
  IEnvironmentalDashboardStats,
  IRecentDashboardRequest,
  IFinancialDashboardStats,
} from "../interfaces/dashboard.interface.js";

import {
  DashboardUtils,
} from "../utils/dashboard.js";

import AppError from "../utils/AppError.js";

// =====================================
// Aggregation Result Interfaces
// =====================================

interface IRequestStatusAggregation {
  _id: RequestStatus;

  count: number;
}

interface IRequestProcessingAggregation {
  pendingRecyclingRequests: number;

  pendingCompletionRequests: number;
}

interface IEnvironmentalAggregation {
  collectedWeight: number;

  recyclableWeight: number;

  nonRecyclableWeight: number;
}

interface IFinancialAggregation {
  successfulPayments: number;

  totalPaidAmountInMinorUnits: number;
}

// =====================================
// Collection Request Aggregation Result
// =====================================

interface IRequestDashboardAggregation {
  statuses: IRequestStatusAggregation[];

  processing: IRequestProcessingAggregation[];

  environmental: IEnvironmentalAggregation[];
}

// =====================================
// Shared Request Dashboard Result
// =====================================

interface IRequestDashboardResult {
  requests: IRequestDashboardStats;

  environmentalImpact:
    IEnvironmentalDashboardStats;
}

// =====================================
// Build Collection Request Aggregation
// =====================================

const buildRequestAggregationPipeline = (
  scope: DashboardScope
): PipelineStage[] => {
  const filter =
    DashboardUtils.buildRequestFilter(scope);

  return [
    {
      $match: filter,
    },

    {
      $facet: {
        // Request status breakdown

        statuses: [
          {
            $group: {
              _id: "$status",

              count: {
                $sum: 1,
              },
            },
          },
        ],

        // Pending recycling and completion

        processing: [
          {
            $group: {
              _id: null,

              pendingRecyclingRequests: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        {
                          $eq: [
                            "$status",
                            REQUEST_STATUS.PAID,
                          ],
                        },

                        {
                          $eq: [
                            "$paymentStatus",
                            PAYMENT_STATUS.PAID,
                          ],
                        },

                        {
                          $eq: [
                            "$processingStatus",
                            PROCESSING_STATUS.PENDING,
                          ],
                        },
                      ],
                    },

                    1,

                    0,
                  ],
                },
              },

              pendingCompletionRequests: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        {
                          $eq: [
                            "$status",
                            REQUEST_STATUS.PAID,
                          ],
                        },

                        {
                          $eq: [
                            "$paymentStatus",
                            PAYMENT_STATUS.PAID,
                          ],
                        },

                        {
                          $eq: [
                            "$processingStatus",
                            PROCESSING_STATUS.PROCESSED,
                          ],
                        },
                      ],
                    },

                    1,

                    0,
                  ],
                },
              },
            },
          },
        ],

        // Environmental statistics

        environmental: [
          {
            $match: {
              "collectionDetails.collectedAt": {
                $type: "date",
              },
            },
          },

          {
            $unwind: "$items",
          },

          {
            $group: {
              _id: null,

              collectedWeight: {
                $sum: {
                  $ifNull: [
                    "$items.actualWeight",
                    0,
                  ],
                },
              },

              recyclableWeight: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        {
                          $eq: [
                            "$processingStatus",
                            PROCESSING_STATUS.PROCESSED,
                          ],
                        },

                        {
                          $eq: [
                            "$items.recycling.status",
                            PROCESSING_STATUS.PROCESSED,
                          ],
                        },
                      ],
                    },

                    {
                      $ifNull: [
                        "$items.recycling.recyclableWeight",
                        0,
                      ],
                    },

                    0,
                  ],
                },
              },

              nonRecyclableWeight: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        {
                          $eq: [
                            "$processingStatus",
                            PROCESSING_STATUS.PROCESSED,
                          ],
                        },

                        {
                          $eq: [
                            "$items.recycling.status",
                            PROCESSING_STATUS.PROCESSED,
                          ],
                        },
                      ],
                    },

                    {
                      $ifNull: [
                        "$items.recycling.nonRecyclableWeight",
                        0,
                      ],
                    },

                    0,
                  ],
                },
              },
            },
          },
        ],
      },
    },
  ];
};

// =====================================
// Get Shared Request Dashboard Statistics
// =====================================

const getRequestDashboardStats = async (
  scope: DashboardScope
): Promise<IRequestDashboardResult> => {
  const pipeline =
    buildRequestAggregationPipeline(scope);

  const results =
    await CollectionRequest
      .aggregate<IRequestDashboardAggregation>(
        pipeline
      )
      .option({
        maxTimeMS: 10000,
      })
      .exec();

  const result = results[0];

  const statusBreakdown =
    DashboardUtils.createEmptyStatusBreakdown();

  for (
    const entry of result?.statuses ?? []
  ) {
    if (
      !REQUEST_STATUS_VALUES.includes(
        entry._id
      )
    ) {
      throw new AppError(
        500,
        "Invalid collection request status in dashboard aggregation"
      );
    }

    statusBreakdown[entry._id] =
      entry.count;
  }

  const processing =
    result?.processing[0];

  const environmental =
    result?.environmental[0];

  const requests: IRequestDashboardStats = {
    totalRequests:
      DashboardUtils.calculateTotalRequests(
        statusBreakdown
      ),

    activeRequests:
      DashboardUtils.calculateActiveRequests(
        statusBreakdown
      ),

    completedRequests:
      statusBreakdown[
        REQUEST_STATUS.COMPLETED
      ],

    rejectedRequests:
      statusBreakdown[
        REQUEST_STATUS.REJECTED
      ],

    cancelledRequests:
      statusBreakdown[
        REQUEST_STATUS.CANCELLED
      ],

    awaitingPaymentRequests:
      statusBreakdown[
        REQUEST_STATUS.AWAITING_PAYMENT
      ],

    pendingRecyclingRequests:
      processing?.pendingRecyclingRequests ??
      0,

    pendingCompletionRequests:
      processing?.pendingCompletionRequests ??
      0,

    statusBreakdown,
  };

  const environmentalImpact =
    DashboardUtils.buildEnvironmentalStats(
      environmental?.collectedWeight ?? 0,

      environmental?.recyclableWeight ?? 0,

      environmental?.nonRecyclableWeight ?? 0
    );

  return {
    requests,

    environmentalImpact,
  };
};

// =====================================
// Get Recent Collection Requests
// =====================================

const getRecentRequests = async (
  scope: DashboardScope,

  limit: number
): Promise<IRecentDashboardRequest[]> => {
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 20
  ) {
    throw new AppError(
      400,
      "Invalid dashboard recent request limit"
    );
  }

  const filter =
    DashboardUtils.buildRequestFilter(scope);

  const requests =
    await CollectionRequest
      .find(filter)
      .select({
        _id: 1,

        requestNumber: 1,

        status: 1,

        paymentStatus: 1,

        processingStatus: 1,

        pricing: 1,

        createdAt: 1,

        updatedAt: 1,

        completedAt: 1,
      })
      .sort({
        createdAt: -1,

        _id: -1,
      })
      .limit(limit)
      .maxTimeMS(10000)
      .lean()
      .exec();

  return requests.map(
    (request): IRecentDashboardRequest => ({
      _id: request._id.toString(),

      requestNumber:
        request.requestNumber,

      status:
        request.status,

      paymentStatus:
        request.paymentStatus,

      processingStatus:
        request.processingStatus,

      estimatedWeight:
        request.pricing.totalEstimatedWeight,

      actualWeight:
        request.pricing.totalActualWeight,

      estimatedFee:
        request.pricing.estimatedFee,

      finalFee:
        request.pricing.finalFee,

      createdAt:
        request.createdAt,

      updatedAt:
        request.updatedAt,

      completedAt:
        request.completedAt,
    })
  );
};

// =====================================
// Get Verified Financial Statistics
// =====================================

const getFinancialStats = async (
  scope: DashboardScope
): Promise<IFinancialDashboardStats> => {
  if (scope.role === "operator") {
    throw new AppError(
      403,
      "Financial dashboard access is not permitted"
    );
  }

  const ownershipFilter =
    DashboardUtils.buildRequestFilter(scope);

  const pipeline: PipelineStage[] = [
    {
      $match: {
        ...ownershipFilter,

        status:
          PAYMENT_ATTEMPT_STATUS.PAID,

        isVerified: true,

        currency:
          PAYMENT_CURRENCY.BDT,

        paidAt: {
          $type: "date",
        },

        verifiedAt: {
          $type: "date",
        },
      },
    },

    {
      $group: {
        _id: null,

        successfulPayments: {
          $sum: 1,
        },

        totalPaidAmountInMinorUnits: {
          $sum: "$amountInMinorUnits",
        },
      },
    },
  ];

  const results =
    await Payment
      .aggregate<IFinancialAggregation>(
        pipeline
      )
      .option({
        maxTimeMS: 10000,
      })
      .exec();

  const result = results[0];

  const totalPaidAmountInMinorUnits =
    result?.totalPaidAmountInMinorUnits ??
    0;

  return {
    currency: PAYMENT_CURRENCY.BDT,

    successfulPayments:
      result?.successfulPayments ?? 0,

    totalPaidAmount:
      DashboardUtils.fromMinorUnits(
        totalPaidAmountInMinorUnits
      ),

    totalPaidAmountInMinorUnits,
  };
};

// =====================================
// Export Dashboard Aggregation Service
// =====================================

export const DashboardAggregationService = {
  getRequestDashboardStats,

  getRecentRequests,

  getFinancialStats,
};