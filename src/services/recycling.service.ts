import { Types } from "mongoose";

import type { ClientSession } from "mongoose";

import CollectionRequest from "../models/CollectionRequest.js";

import {
  lockRecyclingCenter,
} from "../utils/lockRecyclingCenter.js";

import type { IAuthenticatedUser } from "../interfaces/auth.interface.js";

import type { IWasteItem } from "../interfaces/collectionRequest.interface.js";

import type {
  IProcessedWasteItem,
  IRecyclingCenterSnapshot,
} from "../interfaces/recycling.interface.js";

import type {
  ProcessRecyclingInput,
  CompleteCollectionRequestInput,
} from "../validations/recycling.validation.js";

import {
  REQUEST_STATUS,
  PAYMENT_STATUS,
  PROCESSING_STATUS,
} from "../constants/statuses.js";

import { USER_ROLES } from "../constants/roles.js";

import AppError from "../utils/AppError.js";

import { RecyclingWeight } from "../utils/recyclingWeight.js";

import { withTransaction } from "../utils/withTransaction.js";

import { CollectionRequestNotificationService } from "./collectionRequestNotification.service.js";

// =====================================
// Validate Operator Role
// =====================================

const validateOperatorRole = (operator: IAuthenticatedUser): void => {
  if (operator.role !== USER_ROLES.OPERATOR) {
    throw new AppError(403, "Only operators can process recycling");
  }
};

// =====================================
// Validate Collection Request ID
// =====================================

const toObjectId = (value: string): Types.ObjectId => {
  if (!/^[a-fA-F0-9]{24}$/.test(value)) {
    throw new AppError(400, "Invalid collection request ID");
  }

  return new Types.ObjectId(value);
};

// =====================================
// Retrieve Assigned Paid Request
// =====================================

const getPaidOperatorRequest = async (
  requestId: string,

  operator: IAuthenticatedUser,

  session: ClientSession,
) => {
  validateOperatorRole(operator);

  const request = await CollectionRequest.findOne({
    _id: toObjectId(requestId),

    operatorId: operator.userId,
  })
    .session(session)
    .lean()
    .exec();

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  if (
    request.status !== REQUEST_STATUS.PAID ||
    request.paymentStatus !== PAYMENT_STATUS.PAID
  ) {
    throw new AppError(
      409,
      "Collection request must be paid before recycling or completion",
    );
  }

  if (!request.collectionDetails.collectedAt) {
    throw new AppError(409, "Waste collection has not been recorded");
  }

  if (request.items.length === 0) {
    throw new AppError(409, "Collection request contains no waste items");
  }

  return request;
};

// =====================================
// Retrieve Required Recycling Centers
// =====================================

// =====================================
// Retrieve And Lock Recycling Centers
// =====================================

const getRecyclingCenterMap = async (
  payload: ProcessRecyclingInput,

  session: ClientSession
): Promise<
  Map<string, IRecyclingCenterSnapshot>
> => {
  // Deduplicate and sort IDs to maintain
  // a consistent acquisition order.

  const centerIds = [
    ...new Set(
      payload.items
        .map(
          (item) => item.recyclingCenterId
        )
        .filter(
          (id): id is string =>
            typeof id === "string"
        )
    ),
  ].sort();

  const centerMap = new Map<
    string,
    IRecyclingCenterSnapshot
  >();

  // Acquire locks sequentially.
  // Do not use Promise.all within
  // the MongoDB transaction.

  for (const centerId of centerIds) {
    const center =
      await lockRecyclingCenter(
        centerId,

        session,

        {
          activeOnly: true,
        }
      );

    if (!center) {
      throw new AppError(
        400,
        `Recycling center is missing or inactive: ${centerId}`
      );
    }

    centerMap.set(
      center._id.toString(),

      {
        _id: center._id,

        name: center.name,

        acceptedCategories:
          center.acceptedCategories,

        isActive:
          center.isActive,
      }
    );
  }

  return centerMap;
};

// =====================================
// Build Processed Waste Items
// =====================================

const buildProcessedWasteItems = (
  existingItems: IWasteItem[],

  submittedItems: ProcessRecyclingInput["items"],

  centerMap: Map<string, IRecyclingCenterSnapshot>,

  processedAt: Date,
): IProcessedWasteItem[] => {
  const submittedItemMap = new Map(
    submittedItems.map((item) => [item.itemId, item]),
  );

  // Reject duplicate item IDs.

  if (submittedItemMap.size !== submittedItems.length) {
    throw new AppError(400, "Duplicate waste item IDs are not allowed");
  }

  // Require every existing waste item.

  if (submittedItems.length !== existingItems.length) {
    throw new AppError(
      400,
      "Recycling information must be provided for every waste item",
    );
  }

  return existingItems.map((existingItem): IProcessedWasteItem => {
    if (!existingItem._id) {
      throw new AppError(409, "Stored waste item ID is missing");
    }

    const itemId = existingItem._id.toString();

    const submittedItem = submittedItemMap.get(itemId);

    if (!submittedItem) {
      throw new AppError(
        400,
        `Recycling information is missing for ${existingItem.categoryName}`,
      );
    }

    // Prevent duplicate processing.

    if (existingItem.recycling.status !== PROCESSING_STATUS.PENDING) {
      throw new AppError(
        409,
        `Waste item has already been processed: ${existingItem.categoryName}`,
      );
    }

    // Actual collection must exist.

    if (
      existingItem.actualWeight === null ||
      existingItem.actualWeight === undefined
    ) {
      throw new AppError(
        409,
        `Actual weight is missing for ${existingItem.categoryName}`,
      );
    }

    // Verify the exact weight balance.

    RecyclingWeight.validateWeightBalance(
      existingItem.actualWeight,

      submittedItem.recyclableWeight,

      submittedItem.nonRecyclableWeight,
    );

    let recyclingCenterId: Types.ObjectId | null = null;

    let recyclingCenterName = "";

    // Validate recycling center assignment.

    if (submittedItem.recyclableWeight > 0) {
      if (!submittedItem.recyclingCenterId) {
        throw new AppError(
          400,
          "Recycling center is required for recyclable waste",
        );
      }

      const center = centerMap.get(submittedItem.recyclingCenterId);

      if (!center || !center.isActive) {
        throw new AppError(400, "Recycling center is missing or inactive");
      }

      const acceptsCategory = center.acceptedCategories.some(
        (categoryId) =>
          categoryId.toString() === existingItem.categoryId.toString(),
      );

      if (!acceptsCategory) {
        throw new AppError(
          400,
          `${center.name} does not accept ${existingItem.categoryName}`,
        );
      }

      recyclingCenterId = center._id;

      recyclingCenterName = center.name;
    } else if (submittedItem.recyclingCenterId) {
      throw new AppError(
        400,
        "Recycling center must not be provided when recyclable weight is zero",
      );
    }

    // Preserve all original collection
    // and pricing information.

    return {
      ...existingItem,

      _id: existingItem._id,

      recycling: {
        recyclableWeight: submittedItem.recyclableWeight,

        nonRecyclableWeight: submittedItem.nonRecyclableWeight,

        recyclingCenterId,

        recyclingCenterName,

        notes: submittedItem.notes ?? "",

        status: PROCESSING_STATUS.PROCESSED,

        processedAt,
      },
    };
  });
};

// =====================================
// Process Collection Request Recycling
// =====================================

const processRecycling = async (
  requestId: string,

  payload: ProcessRecyclingInput,

  operator: IAuthenticatedUser,
) => {
  validateOperatorRole(operator);

  return withTransaction(async (session) => {
    const existingRequest = await getPaidOperatorRequest(
      requestId,

      operator,

      session,
    );

    // Prevent duplicate processing.

    if (existingRequest.processingStatus !== PROCESSING_STATUS.PENDING) {
      throw new AppError(409, "Collection request has already been processed");
    }

    const centerMap = await getRecyclingCenterMap(
      payload,

      session,
    );

    const now = new Date();

    const processedItems = buildProcessedWasteItems(
      existingRequest.items,

      payload.items,

      centerMap,

      now,
    );

    // Update the request atomically.

    const processedRequest = await CollectionRequest.findOneAndUpdate(
      {
        _id: existingRequest._id,

        operatorId: operator.userId,

        assignedAt: existingRequest.assignedAt,

        status: REQUEST_STATUS.PAID,

        paymentStatus: PAYMENT_STATUS.PAID,

        processingStatus: PROCESSING_STATUS.PENDING,
      },

      {
        $set: {
          items: processedItems,

          processingStatus: PROCESSING_STATUS.PROCESSED,
        },

        $push: {
          statusHistory: {
            status: REQUEST_STATUS.PAID,

            changedBy: operator.userId,

            note: "Waste recycling processing completed",

            changedAt: now,
          },
        },
      },

      {
        returnDocument: "after",

        runValidators: true,

        session,
      },
    )
      .lean()
      .exec();

    if (!processedRequest) {
      throw new AppError(
        409,
        "Collection request was modified by another operation",
      );
    }

    // Notify the customer within the
    // same recycling transaction.

    await CollectionRequestNotificationService.notifyRecyclingCompleted(
      processedRequest,

      session,
    );

    return processedRequest;
  });
};

// =====================================
// Validate Processed Waste Items
// =====================================

const validateProcessedWasteItems = (items: IWasteItem[]): void => {
  // Ensure the request contains waste items.

  if (items.length === 0) {
    throw new AppError(409, "Collection request contains no waste items");
  }

  const itemIds = new Set<string>();

  for (const item of items) {
    // Verify stored item identity.

    if (!item._id) {
      throw new AppError(409, "Stored waste item ID is missing");
    }

    const itemId = item._id.toString();

    if (itemIds.has(itemId)) {
      throw new AppError(409, "Duplicate stored waste item ID");
    }

    itemIds.add(itemId);

    // Verify actual collection information.

    if (item.actualWeight === null || item.actualWeight === undefined) {
      throw new AppError(
        409,
        `Actual weight is missing for ${item.categoryName}`,
      );
    }

    // Verify recycling processing status.

    if (
      !item.recycling ||
      item.recycling.status !== PROCESSING_STATUS.PROCESSED
    ) {
      throw new AppError(
        409,
        `Recycling is incomplete for ${item.categoryName}`,
      );
    }

    // Verify recycling processing timestamp.

    if (
      !item.recycling.processedAt ||
      !Number.isFinite(item.recycling.processedAt.getTime())
    ) {
      throw new AppError(
        409,
        `Recycling processing date is missing or invalid for ${item.categoryName}`,
      );
    }

    // Verify stored recycling weight balance.

    try {
      RecyclingWeight.validateWeightBalance(
        item.actualWeight,

        item.recycling.recyclableWeight,

        item.recycling.nonRecyclableWeight,
      );
    } catch (error: unknown) {
      if (error instanceof AppError) {
        throw new AppError(
          409,
          `Stored recycling weights are inconsistent for ${item.categoryName}`,
        );
      }

      throw error;
    }

    // Verify recycling center information.

    if (item.recycling.recyclableWeight > 0) {
      if (
        !item.recycling.recyclingCenterId ||
        !item.recycling.recyclingCenterName.trim()
      ) {
        throw new AppError(
          409,
          `Recycling center information is missing for ${item.categoryName}`,
        );
      }
    } else {
      if (
        item.recycling.recyclingCenterId !== null ||
        item.recycling.recyclingCenterName !== ""
      ) {
        throw new AppError(
          409,
          `Unexpected recycling center information for ${item.categoryName}`,
        );
      }
    }
  }
};

// =====================================
// Complete Collection Request
// =====================================

const completeCollectionRequest = async (
  requestId: string,

  payload: CompleteCollectionRequestInput,

  operator: IAuthenticatedUser,
) => {
  // Verify authorized operator role.

  validateOperatorRole(operator);

  return withTransaction(async (session) => {
    // Retrieve assigned paid request.

    const existingRequest = await getPaidOperatorRequest(
      requestId,

      operator,

      session,
    );

    // Verify request-level processing status.

    if (existingRequest.processingStatus !== PROCESSING_STATUS.PROCESSED) {
      throw new AppError(
        409,
        "Recycling processing must be completed before completing the collection request",
      );
    }

    // Prevent inconsistent completion state.

    if (existingRequest.completedAt !== null) {
      throw new AppError(
        409,
        "Collection request already has a completion date",
      );
    }

    // Verify every processed waste item.

    validateProcessedWasteItems(existingRequest.items);

    const now = new Date();

    const completionNotes = payload.notes.trim();

    // Preserve the status history note limit.

    const historyNote =
      completionNotes.length > 0
        ? `Collection request completed. ${completionNotes}`.slice(0, 1000)
        : "Collection request completed successfully";

    // Complete the request atomically.

    const completedRequest = await CollectionRequest.findOneAndUpdate(
      {
        _id: existingRequest._id,

        operatorId: operator.userId,

        assignedAt: existingRequest.assignedAt,

        status: REQUEST_STATUS.PAID,

        paymentStatus: PAYMENT_STATUS.PAID,

        processingStatus: PROCESSING_STATUS.PROCESSED,

        completedAt: null,
      },

      {
        $set: {
          status: REQUEST_STATUS.COMPLETED,

          completedAt: now,
        },

        $push: {
          statusHistory: {
            status: REQUEST_STATUS.COMPLETED,

            changedBy: operator.userId,

            note: historyNote,

            changedAt: now,
          },
        },
      },

      {
        returnDocument: "after",

        runValidators: true,

        session,
      },
    )
      .lean()
      .exec();

    // Protect against concurrent updates.

    if (!completedRequest) {
      throw new AppError(
        409,
        "Collection request was modified by another operation",
      );
    }

    // Notify the customer within the
    // same request completion transaction.

    await CollectionRequestNotificationService.notifyRequestCompleted(
      completedRequest,

      session,
    );

    return completedRequest;
  });
};

// =====================================
// Export Recycling Service
// =====================================

export const RecyclingService = {
  processRecycling,

  completeCollectionRequest,
};
