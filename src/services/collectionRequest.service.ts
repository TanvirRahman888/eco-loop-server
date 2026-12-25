import { Types } from "mongoose";

import CollectionRequest from "../models/CollectionRequest.js";

import WasteCategory from "../models/WasteCategory.js";

import ServiceArea from "../models/ServiceArea.js";

import {
  USER_ROLES,
  ACCOUNT_STATUS,
} from "../constants/roles.js";

import type {
  UserRole,
} from "../constants/roles.js";

import {
  REQUEST_STATUS,
  PAYMENT_STATUS,
  PROCESSING_STATUS,
  CANCELLABLE_REQUEST_STATUSES,
  REQUEST_STATUS_TRANSITIONS,
} from "../constants/statuses.js";

import type {
  RequestStatus,
  PaymentStatus,
  ProcessingStatus,
} from "../constants/statuses.js";

import type {
  IAuthenticatedUser,
} from "../interfaces/auth.interface.js";

import type {
  ICollectionRequest,
  IWasteItem,
  IOperatorSnapshot,
} from "../interfaces/collectionRequest.interface.js";

import type {
  IPaginationMeta,
} from "../interfaces/response.interface.js";

import type {
  CreateCollectionRequestInput,
  CustomerCollectionRequestQuery,
  AdminCollectionRequestQuery,
  OperatorCollectionRequestQuery,
  CancelCollectionRequestInput,
  ApproveCollectionRequestInput,
  RejectCollectionRequestInput,
  ReassignOperatorInput,
  ScheduleCollectionRequestInput,
  CollectWasteInput,
  ConfirmFinalFeeInput,
} from "../validations/collectionRequest.validation.js";

import AppError from "../utils/AppError.js";

import {
  CollectionFee,
} from "../utils/collectionFee.js";

import generateRequestNumber from "../utils/generateRequestNumber.js";

import {
  UserLookupService,
} from "./userLookup.service.js";

import {
  withTransaction,
} from "../utils/withTransaction.js";

import {
  CollectionRequestNotificationService,
} from "./collectionRequestNotification.service.js";

// =====================================
// Collection Request Configuration
// =====================================

const MAX_REQUEST_NUMBER_ATTEMPTS = 5;

const APPLICATION_CURRENCY = "BDT";

const BANGLADESH_UTC_OFFSET = "+06:00";

// =====================================
// Operator Assignment Statuses
// =====================================

const REASSIGNABLE_REQUEST_STATUSES:
  readonly RequestStatus[] = [
    REQUEST_STATUS.APPROVED,
    REQUEST_STATUS.SCHEDULED,
  ];

// =====================================
// Collection Request Query Types
// =====================================

type CollectionRequestListQuery =
  | CustomerCollectionRequestQuery
  | AdminCollectionRequestQuery
  | OperatorCollectionRequestQuery;

interface IRequestOwnershipFilter {
  customerId?: string;

  operatorId?: string;
}

interface IRequestFilter
  extends IRequestOwnershipFilter {
  _id?: Types.ObjectId;

  status?:
    | RequestStatus
    | {
        $in: RequestStatus[];
      };

  paymentStatus?: PaymentStatus;

  processingStatus?: ProcessingStatus;

  "pickup.areaId"?: Types.ObjectId;

  "items.categoryId"?: Types.ObjectId;

  $or?: Record<string, RegExp>[];
}

// =====================================
// Collection Request Sort Field Mapping
// =====================================

const SORT_FIELD_MAP: Record<
  CollectionRequestListQuery["sortBy"],
  string
> = {
  createdAt: "createdAt",

  updatedAt: "updatedAt",

  requestNumber: "requestNumber",

  preferredDate: "pickup.preferredDate",

  estimatedFee: "pricing.estimatedFee",

  finalFee: "pricing.finalFee",
};

// =====================================
// Convert Bangladesh Calendar Date
// =====================================

const toPickupDate = (
  date: string
): Date => {
  const pickupDate = new Date(
    `${date}T00:00:00${BANGLADESH_UTC_OFFSET}`
  );

  if (
    !Number.isFinite(
      pickupDate.getTime()
    )
  ) {
    throw new AppError(
      400,
      "Invalid pickup date"
    );
  }

  return pickupDate;
};

// =====================================
// Validate Active User Role
// =====================================

const validateUserRole = (
  user: IAuthenticatedUser,

  requiredRole: UserRole
): void => {
  if (
    user.accountStatus !==
    ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(
      403,
      "Your account is inactive"
    );
  }

  if (user.role !== requiredRole) {
    throw new AppError(
      403,
      "You do not have permission to perform this operation"
    );
  }
};

// =====================================
// Validate Customer Account
// =====================================

const validateCustomerAccount = (
  customer: IAuthenticatedUser
): void => {
  if (
    customer.role !==
    USER_ROLES.CUSTOMER
  ) {
    throw new AppError(
      403,
      "Only customers can create collection requests"
    );
  }

  if (
    customer.accountStatus !==
    ACCOUNT_STATUS.ACTIVE
  ) {
    throw new AppError(
      403,
      "Your account is inactive"
    );
  }
};

// =====================================
// Escape Regular Expression Characters
// =====================================

const escapeRegex = (
  value: string
): string =>
  value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

// =====================================
// Convert Collection Request ID
// =====================================

const toRequestObjectId = (
  requestId: string
): Types.ObjectId => {
  if (
    !/^[a-fA-F0-9]{24}$/.test(
      requestId
    )
  ) {
    throw new AppError(
      400,
      "Invalid collection request ID"
    );
  }

  return new Types.ObjectId(
    requestId
  );
};

// =====================================
// Validate Request Status Transition
// =====================================

const validateRequestStatusTransition = (
  currentStatus: RequestStatus,

  nextStatus: RequestStatus
): void => {
  const allowedTransitions =
    REQUEST_STATUS_TRANSITIONS[
      currentStatus
    ];

  if (
    !allowedTransitions.includes(
      nextStatus
    )
  ) {
    throw new AppError(
      409,
      `Collection request cannot transition from ${currentStatus} to ${nextStatus}`
    );
  }
};

// =====================================
// Validate Unpaid Request
// =====================================

const validateUnpaidRequest = (
  paymentStatus: PaymentStatus
): void => {
  if (
    paymentStatus !==
    PAYMENT_STATUS.UNPAID
  ) {
    throw new AppError(
      409,
      "Operation is not allowed in the current payment status"
    );
  }
};

// =====================================
// Handle Concurrent Request Conflict
// =====================================

const throwRequestUpdateConflict =
  (): never => {
    throw new AppError(
      409,
      "Collection request has changed. Please refresh and try again."
    );
  };

// =====================================
// Build Trusted Operator Assignment
// =====================================

const buildOperatorAssignment = async (
  operatorId: string
): Promise<{
  operatorId: string;
  operator: IOperatorSnapshot;
}> => {
  const operator =
    await UserLookupService
      .getActiveOperatorById(
        operatorId
      );

  const snapshot: IOperatorSnapshot = {
    name: operator.name,

    email: operator.email,

    phone: operator.phone,
  };

  return {
    operatorId: operator.userId,

    operator: snapshot,
  };
};

// =====================================
// Build Waste Item Snapshots
// =====================================

const buildWasteItems = async (
  items: CreateCollectionRequestInput["items"]
): Promise<IWasteItem[]> => {
  const categoryIds = items.map(
    (item) =>
      new Types.ObjectId(
        item.categoryId
      )
  );

  const categories = await WasteCategory
    .find({
      _id: {
        $in: categoryIds,
      },
    })
    .select(
      "_id name image pricePerKg isActive"
    )
    .lean()
    .exec();

  const categoryMap = new Map(
    categories.map((category) => [
      category._id.toString(),

      category,
    ])
  );

  return items.map((item) => {
    const category = categoryMap.get(
      item.categoryId
    );

    if (!category) {
      throw new AppError(
        400,
        `Waste category not found: ${item.categoryId}`
      );
    }

    if (!category.isActive) {
      throw new AppError(
        400,
        `Waste category is inactive: ${category.name}`
      );
    }

    const estimatedFee =
      CollectionFee.calculateItemFee(
        item.estimatedWeight,

        category.pricePerKg
      );

    const wasteItem: IWasteItem = {
      categoryId: category._id,

      categoryName: category.name,

      categoryImage: category.image,

      pricePerKg: category.pricePerKg,

      estimatedWeight:
        item.estimatedWeight,

      actualWeight: null,

      description: item.description,

      wasteImage: item.wasteImage,

      estimatedFee,

      finalFee: null,

      recycling: {
        recyclableWeight: 0,

        nonRecyclableWeight: 0,

        recyclingCenterId: null,

        recyclingCenterName: "",

        notes: "",

        status:
          PROCESSING_STATUS.PENDING,

        processedAt: null,
      },
    };

    return wasteItem;
  });
};

// =====================================
// Retrieve Active Service Area
// =====================================

const getActiveServiceArea = async (
  areaId: string
) => {
  const serviceArea = await ServiceArea
    .findById(areaId)
    .select("_id name city isActive")
    .lean()
    .exec();

  if (!serviceArea) {
    throw new AppError(
      400,
      "Selected service area not found"
    );
  }

  if (!serviceArea.isActive) {
    throw new AppError(
      400,
      "Selected service area is inactive"
    );
  }

  return serviceArea;
};

// =====================================
// Detect Duplicate Request Number
// =====================================

const isDuplicateRequestNumberError = (
  error: unknown
): boolean => {
  if (
    typeof error !== "object" ||
    error === null
  ) {
    return false;
  }

  const databaseError = error as {
    code?: number;

    keyPattern?: Record<
      string,
      unknown
    >;

    keyValue?: Record<
      string,
      unknown
    >;
  };

  if (databaseError.code !== 11000) {
    return false;
  }

  return (
    Object.prototype.hasOwnProperty.call(
      databaseError.keyPattern ?? {},
      "requestNumber"
    ) ||
    Object.prototype.hasOwnProperty.call(
      databaseError.keyValue ?? {},
      "requestNumber"
    )
  );
};

// =====================================
// Collection Request Creation Data
// =====================================

type CollectionRequestCreationData =
  Omit<
    ICollectionRequest,
    | "requestNumber"
    | "createdAt"
    | "updatedAt"
  >;

// =====================================
// Save Request With Collision Retry
// =====================================

const saveCollectionRequest = async (
  data: CollectionRequestCreationData
) => {
  // Resolve active administrator IDs
  // before starting the transaction.

  const adminIds =
    await UserLookupService
      .getActiveAdminIds();

  for (
    let attempt = 1;
    attempt <= MAX_REQUEST_NUMBER_ATTEMPTS;
    attempt++
  ) {
    const requestNumber =
      generateRequestNumber();

    try {
      return await withTransaction(
        async (session) => {
          const collectionRequest =
            new CollectionRequest({
              ...data,

              requestNumber,
            });

          await collectionRequest.save({
            session,
          });

          await CollectionRequestNotificationService
            .notifyNewRequest(
              collectionRequest,

              adminIds,

              session
            );

          return collectionRequest;
        }
      );
    } catch (error: unknown) {
      if (
        !isDuplicateRequestNumberError(
          error
        )
      ) {
        throw error;
      }

      if (
        attempt ===
        MAX_REQUEST_NUMBER_ATTEMPTS
      ) {
        throw new AppError(
          503,
          "Unable to generate a unique collection request number. Please try again."
        );
      }
    }
  }

  throw new AppError(
    503,
    "Unable to create collection request"
  );
};

// =====================================
// Customer: Create Collection Request
// =====================================

const createCollectionRequest = async (
  payload: CreateCollectionRequestInput,

  customer: IAuthenticatedUser
) => {
  validateCustomerAccount(customer);

  const [
    wasteItems,

    serviceArea,
  ] = await Promise.all([
    buildWasteItems(payload.items),

    getActiveServiceArea(
      payload.pickup.areaId
    ),
  ]);

  const totalEstimatedWeight =
    CollectionFee.calculateTotalWeight(
      wasteItems.map(
        (item) =>
          item.estimatedWeight
      )
    );

  const totalEstimatedFee =
    CollectionFee.calculateTotalFee(
      wasteItems.map(
        (item) =>
          item.estimatedFee
      )
    );

  const now = new Date();

  const requestData:
    CollectionRequestCreationData = {
      customerId: customer.userId,

      customer: {
        name: customer.name,

        email: customer.email,

        phone: payload.contactPhone,
      },

      operatorId: null,

      operator: {
        name: "",

        email: "",

        phone: "",
      },

      items: wasteItems,

      pickup: {
        address:
          payload.pickup.address,

        areaId:
          serviceArea._id,

        areaName:
          serviceArea.name,

        city:
          serviceArea.city,

        preferredDate:
          toPickupDate(
            payload.pickup.preferredDate
          ),

        preferredTimeSlot:
          payload.pickup.preferredTimeSlot,

        instructions:
          payload.pickup.instructions,
      },

      schedule: {
        confirmedDate: null,

        confirmedTimeSlot: null,

        scheduledAt: null,
      },

      collectionDetails: {
        collectedAt: null,

        proofImage: "",

        notes: "",
      },

      pricing: {
        currency:
          APPLICATION_CURRENCY,

        totalEstimatedWeight,

        totalActualWeight: null,

        estimatedFee:
          totalEstimatedFee,

        finalFee: null,
      },

      status:
        REQUEST_STATUS.REQUESTED,

      paymentStatus:
        PAYMENT_STATUS.UNPAID,

      processingStatus:
        PROCESSING_STATUS.PENDING,

      approvedBy: null,

      approvedAt: null,

      assignedBy: null,

      assignedAt: null,

      rejectionReason: "",

      rejectedBy: null,

      rejectedAt: null,

      cancellationReason: "",

      cancelledBy: null,

      cancelledAt: null,

      completedAt: null,

      statusHistory: [
        {
          status:
            REQUEST_STATUS.REQUESTED,

          changedBy:
            customer.userId,

          note:
            "Collection request submitted",

          changedAt: now,
        },
      ],
    };

  const collectionRequest =
    await saveCollectionRequest(
      requestData
    );

  return collectionRequest;
};

// =====================================
// Build Collection Request Filters
// =====================================

const buildCollectionRequestFilter = (
  query: CollectionRequestListQuery,

  ownership: IRequestOwnershipFilter,

  searchCustomerName: boolean
): IRequestFilter => {
  const filter: IRequestFilter = {
    ...ownership,
  };

  // Request status filter
  if (query.status !== undefined) {
    filter.status = query.status;
  }

  // Payment status filter
  if (
    query.paymentStatus !== undefined
  ) {
    filter.paymentStatus =
      query.paymentStatus;
  }

  // Recycling processing status filter
  if (
    query.processingStatus !== undefined
  ) {
    filter.processingStatus =
      query.processingStatus;
  }

  // Service area filter
  if (query.areaId !== undefined) {
    filter["pickup.areaId"] =
      new Types.ObjectId(
        query.areaId
      );
  }

  // Waste category filter
  if (
    query.categoryId !== undefined
  ) {
    filter["items.categoryId"] =
      new Types.ObjectId(
        query.categoryId
      );
  }

  // Safe case-insensitive search
  if (query.search !== undefined) {
    const searchRegex = new RegExp(
      escapeRegex(query.search),

      "i"
    );

    filter.$or = [
      {
        requestNumber: searchRegex,
      },
    ];

    // Enable customer name search
    // only for authorized roles
    if (searchCustomerName) {
      filter.$or.push({
        "customer.name": searchRegex,
      });
    }
  }

  return filter;
};

// =====================================
// Shared Collection Request Listing
// =====================================

const listCollectionRequests = async (
  query: CollectionRequestListQuery,

  ownership: IRequestOwnershipFilter,

  searchCustomerName: boolean = false
) => {
  const {
    page,

    limit,

    sortBy,

    sortOrder,
  } = query;

  const filter =
    buildCollectionRequestFilter(
      query,

      ownership,

      searchCustomerName
    );

  const skip =
    (page - 1) * limit;

  const sortDirection: 1 | -1 =
    sortOrder === "asc" ? 1 : -1;

  const sortOptions: Record<
    string,
    1 | -1
  > = {
    [SORT_FIELD_MAP[sortBy]]:
      sortDirection,

    _id: 1,
  };

  const [
    data,

    total,
  ] = await Promise.all([
    CollectionRequest
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),

    CollectionRequest
      .countDocuments(filter)
      .exec(),
  ]);

  const meta: IPaginationMeta = {
    page,

    limit,

    total,

    totalPages:
      Math.ceil(total / limit),
  };

  return {
    data,

    meta,
  };
};

// =====================================
// Shared Collection Request Details
// =====================================

const findCollectionRequestById =
  async (
    requestId: string,

    ownership: IRequestOwnershipFilter
  ) => {
    const filter: IRequestFilter = {
      _id:
        toRequestObjectId(requestId),

      ...ownership,
    };

    const collectionRequest =
      await CollectionRequest
        .findOne(filter)
        .lean()
        .exec();

    if (!collectionRequest) {
      throw new AppError(
        404,
        "Collection request not found"
      );
    }

    return collectionRequest;
  };

// =====================================
// Customer: Retrieve Own Requests
// =====================================

const getCustomerCollectionRequests =
  async (
    query: CustomerCollectionRequestQuery,

    customer: IAuthenticatedUser
  ) => {
    validateUserRole(
      customer,

      USER_ROLES.CUSTOMER
    );

    return listCollectionRequests(
      query,

      {
        customerId:
          customer.userId,
      }
    );
  };

// =====================================
// Customer: Retrieve Own Request Details
// =====================================

const getCustomerCollectionRequestById =
  async (
    requestId: string,

    customer: IAuthenticatedUser
  ) => {
    validateUserRole(
      customer,

      USER_ROLES.CUSTOMER
    );

    return findCollectionRequestById(
      requestId,

      {
        customerId:
          customer.userId,
      }
    );
  };

// =====================================
// Admin: Retrieve All Requests
// =====================================

const getAllCollectionRequests =
  async (
    query: AdminCollectionRequestQuery,

    admin: IAuthenticatedUser
  ) => {
    validateUserRole(
      admin,

      USER_ROLES.ADMIN
    );

    const ownership:
      IRequestOwnershipFilter = {};

    // Optional customer filter
    if (
      query.customerId !== undefined
    ) {
      ownership.customerId =
        query.customerId;
    }

    // Optional operator filter
    if (
      query.operatorId !== undefined
    ) {
      ownership.operatorId =
        query.operatorId;
    }

    return listCollectionRequests(
      query,

      ownership,

      true
    );
  };

// =====================================
// Admin: Retrieve Request Details
// =====================================

const getCollectionRequestById =
  async (
    requestId: string,

    admin: IAuthenticatedUser
  ) => {
    validateUserRole(
      admin,

      USER_ROLES.ADMIN
    );

    return findCollectionRequestById(
      requestId,

      {}
    );
  };

// =====================================
// Operator: Retrieve Assigned Requests
// =====================================

const getOperatorCollectionRequests =
  async (
    query: OperatorCollectionRequestQuery,

    operator: IAuthenticatedUser
  ) => {
    validateUserRole(
      operator,

      USER_ROLES.OPERATOR
    );

    return listCollectionRequests(
      query,

      {
        operatorId:
          operator.userId,
      },

      true
    );
  };

// =====================================
// Operator: Retrieve Assigned Request
// =====================================

const getOperatorCollectionRequestById =
  async (
    requestId: string,

    operator: IAuthenticatedUser
  ) => {
    validateUserRole(
      operator,

      USER_ROLES.OPERATOR
    );

    return findCollectionRequestById(
      requestId,

      {
        operatorId:
          operator.userId,
      }
    );
  };

// =====================================
// Shared Atomic Cancellation
// =====================================

const cancelCollectionRequest = async (
  requestId: string,

  payload: CancelCollectionRequestInput,

  actor: IAuthenticatedUser,

  ownership: IRequestOwnershipFilter
) => {
  const baseFilter: IRequestFilter = {
    _id:
      toRequestObjectId(requestId),

    ...ownership,
  };

  const now = new Date();

  // Update only when the current
  // request state permits cancellation
  const adminIds =
    await UserLookupService
      .getActiveAdminIds();

  return withTransaction(
    async (session) => {
      const cancelledRequest =
        await CollectionRequest
          .findOneAndUpdate(
            {
              ...baseFilter,

              status: {
                $in: [
                  ...CANCELLABLE_REQUEST_STATUSES,
                ],
              },

              paymentStatus:
                PAYMENT_STATUS.UNPAID,
            },

            {
              $set: {
                status:
                  REQUEST_STATUS.CANCELLED,

                cancellationReason:
                  payload.reason,

                cancelledBy:
                  actor.userId,

                cancelledAt: now,
              },

              $push: {
                statusHistory: {
                  status:
                    REQUEST_STATUS.CANCELLED,

                  changedBy:
                    actor.userId,

                  note:
                    payload.reason,

                  changedAt: now,
                },
              },
            },

            {
              new: true,

              runValidators: true,

              session,
            }
          )
          .lean()
          .exec();

      if (cancelledRequest) {
        await CollectionRequestNotificationService
          .notifyRequestCancelled(
            cancelledRequest,

            adminIds,

            actor.userId,

            session
          );

        return cancelledRequest;
      }

      // Distinguish inaccessible requests
      // from invalid status transitions
      const existingRequest =
        await CollectionRequest
          .findOne(baseFilter)
          .session(session)
          .select(
            "_id status paymentStatus"
          )
          .lean()
          .exec();

      if (!existingRequest) {
        throw new AppError(
          404,
          "Collection request not found"
        );
      }

      if (
        !CANCELLABLE_REQUEST_STATUSES.includes(
          existingRequest.status
        )
      ) {
        throw new AppError(
          409,
          `Collection request cannot be cancelled in ${existingRequest.status} status`
        );
      }

      if (
        existingRequest.paymentStatus !==
        PAYMENT_STATUS.UNPAID
      ) {
        throw new AppError(
          409,
          "Collection request cannot be cancelled in its current payment status"
        );
      }

      return throwRequestUpdateConflict();
    }
  );
};

// =====================================
// Customer: Cancel Own Request
// =====================================

const cancelCustomerCollectionRequest =
  async (
    requestId: string,

    payload: CancelCollectionRequestInput,

    customer: IAuthenticatedUser
  ) => {
    validateUserRole(
      customer,

      USER_ROLES.CUSTOMER
    );

    return cancelCollectionRequest(
      requestId,

      payload,

      customer,

      {
        customerId:
          customer.userId,
      }
    );
  };

// =====================================
// Admin: Cancel Collection Request
// =====================================

const cancelAdminCollectionRequest =
  async (
    requestId: string,

    payload: CancelCollectionRequestInput,

    admin: IAuthenticatedUser
  ) => {
    validateUserRole(
      admin,

      USER_ROLES.ADMIN
    );

    return cancelCollectionRequest(
      requestId,

      payload,

      admin,

      {}
    );
  };

// =====================================
// Admin: Approve Collection Request
// =====================================

const approveCollectionRequest = async (
  requestId: string,

  payload: ApproveCollectionRequestInput,

  admin: IAuthenticatedUser
) => {
  // Verify administrator permissions.

  validateUserRole(
    admin,

    USER_ROLES.ADMIN
  );

  const existingRequest =
    await findCollectionRequestById(
      requestId,

      {}
    );

  validateRequestStatusTransition(
    existingRequest.status,

    REQUEST_STATUS.APPROVED
  );

  validateUnpaidRequest(
    existingRequest.paymentStatus
  );

  if (
    existingRequest.operatorId !== null
  ) {
    throw new AppError(
      409,
      "Collection request already has an assigned operator"
    );
  }

  const assignment =
    await buildOperatorAssignment(
      payload.operatorId
    );

  const now = new Date();

  // Approve, assign and notify within
  // the same database transaction.

  return withTransaction(
    async (session) => {
      const approvedRequest =
        await CollectionRequest
          .findOneAndUpdate(
            {
              _id:
                existingRequest._id,

              status:
                REQUEST_STATUS.REQUESTED,

              paymentStatus:
                PAYMENT_STATUS.UNPAID,

              operatorId: null,
            },

            {
              $set: {
                status:
                  REQUEST_STATUS.APPROVED,

                operatorId:
                  assignment.operatorId,

                operator:
                  assignment.operator,

                approvedBy:
                  admin.userId,

                approvedAt: now,

                assignedBy:
                  admin.userId,

                assignedAt: now,
              },

              $push: {
                statusHistory: {
                  status:
                    REQUEST_STATUS.APPROVED,

                  changedBy:
                    admin.userId,

                  note:
                    `Request approved and assigned to operator ${assignment.operatorId}`,

                  changedAt: now,
                },
              },
            },

            {
              new: true,

              runValidators: true,

              session,
            }
          )
          .lean()
          .exec();

      if (!approvedRequest) {
        return throwRequestUpdateConflict();
      }

      // Notify the customer.

      await CollectionRequestNotificationService
        .notifyRequestApproved(
          approvedRequest,

          session
        );

      // Notify the assigned operator.

      await CollectionRequestNotificationService
        .notifyOperatorAssigned(
          approvedRequest,

          session
        );

      return approvedRequest;
    }
  );
};

// =====================================
// Admin: Reject Collection Request
// =====================================

const rejectCollectionRequest = async (
  requestId: string,

  payload: RejectCollectionRequestInput,

  admin: IAuthenticatedUser
) => {
  validateUserRole(
    admin,

    USER_ROLES.ADMIN
  );

  const existingRequest =
    await findCollectionRequestById(
      requestId,

      {}
    );

  validateRequestStatusTransition(
    existingRequest.status,

    REQUEST_STATUS.REJECTED
  );

  validateUnpaidRequest(
    existingRequest.paymentStatus
  );

  const now = new Date();

  // Reject and notify atomically.

  return withTransaction(
    async (session) => {
      const rejectedRequest =
        await CollectionRequest
          .findOneAndUpdate(
            {
              _id:
                existingRequest._id,

              status:
                existingRequest.status,

              paymentStatus:
                PAYMENT_STATUS.UNPAID,
            },

            {
              $set: {
                status:
                  REQUEST_STATUS.REJECTED,

                rejectionReason:
                  payload.reason,

                rejectedBy:
                  admin.userId,

                rejectedAt: now,
              },

              $push: {
                statusHistory: {
                  status:
                    REQUEST_STATUS.REJECTED,

                  changedBy:
                    admin.userId,

                  note:
                    payload.reason,

                  changedAt: now,
                },
              },
            },

            {
              new: true,

              runValidators: true,

              session,
            }
          )
          .lean()
          .exec();

      if (!rejectedRequest) {
        return throwRequestUpdateConflict();
      }

      await CollectionRequestNotificationService
        .notifyRequestRejected(
          rejectedRequest,

          session
        );

      return rejectedRequest;
    }
  );
};

// =====================================
// Admin: Reassign Collection Request
// =====================================

// =====================================
// Admin: Reassign Collection Request
// =====================================

const reassignCollectionRequestOperator =
  async (
    requestId: string,

    payload: ReassignOperatorInput,

    admin: IAuthenticatedUser
  ) => {
    // Verify administrator permissions.

    validateUserRole(
      admin,

      USER_ROLES.ADMIN
    );

    // Retrieve the current request.

    const existingRequest =
      await findCollectionRequestById(
        requestId,

        {}
      );

    // Verify reassignment eligibility.

    if (
      !REASSIGNABLE_REQUEST_STATUSES.includes(
        existingRequest.status
      )
    ) {
      throw new AppError(
        409,

        `Operator cannot be reassigned in ${existingRequest.status} status`
      );
    }

    // Verify payment status.

    validateUnpaidRequest(
      existingRequest.paymentStatus
    );

    // Verify an existing assignment.

    const previousOperatorId =
      existingRequest.operatorId;

    if (!previousOperatorId) {
      throw new AppError(
        409,

        "Collection request does not have an assigned operator"
      );
    }

    // Verify the new operator.

    const assignment =
      await buildOperatorAssignment(
        payload.operatorId
      );

    // Prevent same-operator reassignment.

    if (
      previousOperatorId ===
      assignment.operatorId
    ) {
      throw new AppError(
        409,

        "This operator is already assigned to the collection request"
      );
    }

    const now = new Date();

    const reassignmentReason =
      payload.reason.trim();

    // Preserve assignment history.

    const historyNote = [
      `Operator reassigned from ${previousOperatorId}`,

      `to ${assignment.operatorId}.`,

      `Reason: ${reassignmentReason}`,
    ]
      .join(" ")
      .slice(0, 1000);

    // Reassign and notify atomically.

    return withTransaction(
      async (session) => {
        const reassignedRequest =
          await CollectionRequest
            .findOneAndUpdate(
              {
                _id:
                  existingRequest._id,

                status:
                  existingRequest.status,

                paymentStatus:
                  PAYMENT_STATUS.UNPAID,

                operatorId:
                  previousOperatorId,

                assignedAt:
                  existingRequest.assignedAt,
              },

              {
                $set: {
                  operatorId:
                    assignment.operatorId,

                  operator:
                    assignment.operator,

                  assignedBy:
                    admin.userId,

                  assignedAt: now,
                },

                $push: {
                  statusHistory: {
                    status:
                      existingRequest.status,

                    changedBy:
                      admin.userId,

                    note: historyNote,

                    changedAt: now,
                  },
                },
              },

              {
                new: true,

                runValidators: true,

                session,
              }
            )
            .lean()
            .exec();

        if (!reassignedRequest) {
          return throwRequestUpdateConflict();
        }

        // Notify all affected participants.

        await CollectionRequestNotificationService
          .notifyOperatorReassigned(
            reassignedRequest,

            previousOperatorId,

            session
          );

        return reassignedRequest;
      }
    );
  };
// =====================================
// Export Collection Request Service
// =====================================


// =====================================
// Validate Assigned Operator Operation
// =====================================

const getOperatorRequestForUpdate = async (
  requestId: string,
  operator: IAuthenticatedUser,
  nextStatus: RequestStatus
) => {
  validateUserRole(
    operator,
    USER_ROLES.OPERATOR
  );

  const existingRequest =
    await findCollectionRequestById(
      requestId,
      {
        operatorId: operator.userId,
      }
    );

  validateRequestStatusTransition(
    existingRequest.status,
    nextStatus
  );

  validateUnpaidRequest(
    existingRequest.paymentStatus
  );

  return existingRequest;
};

// =====================================
// Operator: Schedule Collection Request
// =====================================

// =====================================
// Operator: Schedule Collection Request
// =====================================

const scheduleCollectionRequest = async (
  requestId: string,

  payload: ScheduleCollectionRequestInput,

  operator: IAuthenticatedUser
) => {
  const existingRequest =
    await getOperatorRequestForUpdate(
      requestId,

      operator,

      REQUEST_STATUS.SCHEDULED
    );

  const now = new Date();

  const confirmedDate =
    toPickupDate(
      payload.confirmedDate
    );

  // Schedule pickup and notify atomically.

  return withTransaction(
    async (session) => {
      const scheduledRequest =
        await CollectionRequest
          .findOneAndUpdate(
            {
              _id:
                existingRequest._id,

              operatorId:
                operator.userId,

              assignedAt:
                existingRequest.assignedAt,

              status:
                REQUEST_STATUS.APPROVED,

              paymentStatus:
                PAYMENT_STATUS.UNPAID,
            },

            {
              $set: {
                status:
                  REQUEST_STATUS.SCHEDULED,

                "schedule.confirmedDate":
                  confirmedDate,

                "schedule.confirmedTimeSlot":
                  payload.confirmedTimeSlot,

                "schedule.scheduledAt":
                  now,
              },

              $push: {
                statusHistory: {
                  status:
                    REQUEST_STATUS.SCHEDULED,

                  changedBy:
                    operator.userId,

                  note:
                    `Pickup scheduled for ${payload.confirmedDate} (${payload.confirmedTimeSlot})`,

                  changedAt:
                    now,
                },
              },
            },

            {
              new: true,

              runValidators: true,

              session,
            }
          )
          .lean()
          .exec();

      if (!scheduledRequest) {
        return throwRequestUpdateConflict();
      }

      // Notify the customer about
      // the confirmed pickup schedule.

      await CollectionRequestNotificationService
        .notifyPickupScheduled(
          scheduledRequest,

          payload.confirmedDate,

          payload.confirmedTimeSlot,

          session
        );

      return scheduledRequest;
    }
  );
};
// =====================================
// Build Collected Waste Items
// =====================================

const buildCollectedWasteItems = (
  existingItems: IWasteItem[],
  submittedItems: CollectWasteInput["items"]
): IWasteItem[] => {
  const actualWeightMap = new Map(
    submittedItems.map((item) => [
      item.categoryId,
      item.actualWeight,
    ])
  );

  if (
    actualWeightMap.size !==
    submittedItems.length
  ) {
    throw new AppError(
      400,
      "Duplicate waste categories are not allowed"
    );
  }

  if (
    submittedItems.length !==
    existingItems.length
  ) {
    throw new AppError(
      400,
      "Actual weight must be provided for every requested waste category"
    );
  }

  return existingItems.map((item) => {
    const categoryId =
      item.categoryId.toString();

    const actualWeight =
      actualWeightMap.get(categoryId);

    if (actualWeight === undefined) {
      throw new AppError(
        400,
        `Actual weight is missing for ${item.categoryName}`
      );
    }

    const finalFee =
      CollectionFee.calculateItemFee(
        actualWeight,
        item.pricePerKg
      );

    return {
      ...item,

      actualWeight,

      finalFee,
    };
  });
};

// =====================================
// Calculate Collected Waste Pricing
// =====================================

const calculateCollectedPricing = (
  items: IWasteItem[]
): {
  totalActualWeight: number;
  finalFee: number;
} => {
  if (items.length === 0) {
    throw new AppError(
      409,
      "Collection request contains no waste items"
    );
  }

  const actualWeights: number[] = [];

  const finalFees: number[] = [];

  for (const item of items) {
    if (
      item.actualWeight === null ||
      item.actualWeight === undefined
    ) {
      throw new AppError(
        409,
        `Actual weight is missing for ${item.categoryName}`
      );
    }

    const calculatedFee =
      CollectionFee.calculateItemFee(
        item.actualWeight,
        item.pricePerKg
      );

    if (
      item.finalFee === null ||
      item.finalFee === undefined ||
      CollectionFee.toMinorUnits(
        item.finalFee
      ) !==
        CollectionFee.toMinorUnits(
          calculatedFee
        )
    ) {
      throw new AppError(
        409,
        `Final fee is inconsistent for ${item.categoryName}`
      );
    }

    actualWeights.push(
      item.actualWeight
    );

    finalFees.push(calculatedFee);
  }

  return {
    totalActualWeight:
      CollectionFee.calculateTotalWeight(
        actualWeights
      ),

    finalFee:
      CollectionFee.calculateTotalFee(
        finalFees
      ),
  };
};

// =====================================
// Operator: Record Actual Waste Collection
// =====================================

// =====================================
// Operator: Record Actual Waste Collection
// =====================================

const collectWaste = async (
  requestId: string,

  payload: CollectWasteInput,

  operator: IAuthenticatedUser
) => {
  const existingRequest =
    await getOperatorRequestForUpdate(
      requestId,

      operator,

      REQUEST_STATUS.COLLECTED
    );

  // Verify confirmed pickup schedule.

  if (
    !existingRequest.schedule.confirmedDate ||
    !existingRequest.schedule.confirmedTimeSlot ||
    !existingRequest.schedule.scheduledAt
  ) {
    throw new AppError(
      409,

      "Collection request does not have a confirmed pickup schedule"
    );
  }

  // Build actual collected waste items.

  const collectedItems =
    buildCollectedWasteItems(
      existingRequest.items,

      payload.items
    );

  // Calculate trusted collection pricing.

  const {
    totalActualWeight,

    finalFee,
  } = calculateCollectedPricing(
    collectedItems
  );

  const now = new Date();

  // Record waste collection and
  // notify the customer atomically.

  return withTransaction(
    async (session) => {
      const collectedRequest =
        await CollectionRequest
          .findOneAndUpdate(
            {
              _id:
                existingRequest._id,

              operatorId:
                operator.userId,

              assignedAt:
                existingRequest.assignedAt,

              status:
                REQUEST_STATUS.SCHEDULED,

              paymentStatus:
                PAYMENT_STATUS.UNPAID,
            },

            {
              $set: {
                items:
                  collectedItems,

                "pricing.totalActualWeight":
                  totalActualWeight,

                "pricing.finalFee":
                  finalFee,

                "collectionDetails.collectedAt":
                  now,

                "collectionDetails.proofImage":
                  payload.proofImage,

                "collectionDetails.notes":
                  payload.notes,

                status:
                  REQUEST_STATUS.COLLECTED,
              },

              $push: {
                statusHistory: {
                  status:
                    REQUEST_STATUS.COLLECTED,

                  changedBy:
                    operator.userId,

                  note:
                    "Actual waste weights recorded and final fees calculated",

                  changedAt:
                    now,
                },
              },
            },

            {
              new: true,

              runValidators: true,

              session,
            }
          )
          .lean()
          .exec();

      if (!collectedRequest) {
        return throwRequestUpdateConflict();
      }

      // Notify the customer.

      await CollectionRequestNotificationService
        .notifyWasteCollected(
          collectedRequest,

          session
        );

      return collectedRequest;
    }
  );
};

// =====================================
// Operator: Confirm Final Collection Fee
// =====================================

const confirmFinalFee = async (
  requestId: string,
  payload: ConfirmFinalFeeInput,
  operator: IAuthenticatedUser
) => {
  if (Object.keys(payload).length !== 0) {
    throw new AppError(
      400,
      "Final fee confirmation does not accept a custom amount"
    );
  }

  const existingRequest =
    await getOperatorRequestForUpdate(
      requestId,
      operator,
      REQUEST_STATUS.AWAITING_PAYMENT
    );

  if (
    !existingRequest.collectionDetails.collectedAt
  ) {
    throw new AppError(
      409,
      "Waste collection has not been recorded"
    );
  }

  const {
    totalActualWeight,
    finalFee,
  } = calculateCollectedPricing(
    existingRequest.items
  );

  if (
    existingRequest.pricing.totalActualWeight === null ||
    existingRequest.pricing.totalActualWeight !==
      totalActualWeight
  ) {
    throw new AppError(
      409,
      "Stored total actual weight is inconsistent"
    );
  }

  if (
    existingRequest.pricing.finalFee === null ||
    CollectionFee.toMinorUnits(
      existingRequest.pricing.finalFee
    ) !==
      CollectionFee.toMinorUnits(
        finalFee
      )
  ) {
    throw new AppError(
      409,
      "Stored final collection fee is inconsistent"
    );
  }

  const now = new Date();

  return withTransaction(
    async (session) => {
      const confirmedRequest =
        await CollectionRequest
          .findOneAndUpdate(
            {
              _id: existingRequest._id,

              operatorId: operator.userId,

              assignedAt:
                existingRequest.assignedAt,

              updatedAt:
                existingRequest.updatedAt,

              status:
                REQUEST_STATUS.COLLECTED,

              paymentStatus:
                PAYMENT_STATUS.UNPAID,
            },
            {
              $set: {
                status:
                  REQUEST_STATUS.AWAITING_PAYMENT,
              },

              $push: {
                statusHistory: {
                  status:
                    REQUEST_STATUS.AWAITING_PAYMENT,

                  changedBy:
                    operator.userId,

                  note:
                    "Final collection fee confirmed. Awaiting customer payment.",

                  changedAt: now,
                },
              },
            },
            {
              new: true,
              runValidators: true,

              session,
            }
          )
          .lean()
          .exec();

      if (!confirmedRequest) {
        return throwRequestUpdateConflict();
      }

      await CollectionRequestNotificationService
        .notifyPaymentRequired(
          confirmedRequest,

          session
        );

      return confirmedRequest;
    }
  );
};

// =====================================
// Export Collection Request Service
// =====================================

export const CollectionRequestService = {
  createCollectionRequest,

  getCustomerCollectionRequests,

  getCustomerCollectionRequestById,

  getAllCollectionRequests,

  getCollectionRequestById,

  getOperatorCollectionRequests,

  getOperatorCollectionRequestById,

  cancelCustomerCollectionRequest,

  cancelAdminCollectionRequest,

  approveCollectionRequest,

  rejectCollectionRequest,

  reassignCollectionRequestOperator,

  scheduleCollectionRequest,

  collectWaste,

  confirmFinalFee,
};
