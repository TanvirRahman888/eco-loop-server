import { Types } from "mongoose";

import RecyclingCenter from "../models/RecyclingCenter.js";
import WasteCategory from "../models/WasteCategory.js";
import CollectionRequest from "../models/CollectionRequest.js";

import AppError from "../utils/AppError.js";

import type {
  IPaginationMeta,
} from "../interfaces/response.interface.js";

import type {
  CreateRecyclingCenterInput,
  UpdateRecyclingCenterInput,
  ActiveRecyclingCenterQuery,
  AdminRecyclingCenterQuery,
} from "../validations/recyclingCenter.validation.js";

import {
  withTransaction,
} from "../utils/withTransaction.js";

import {
  lockRecyclingCenter,
} from "../utils/lockRecyclingCenter.js";

// =====================================
// Active Recycling Center Projection
// =====================================

const ACTIVE_PROJECTION = "-createdBy";

// =====================================
// Escape Regular Expression Characters
// =====================================

const escapeRegex = (value: string): string => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

// =====================================
// Create Exact Case-Insensitive Regex
// =====================================

const createExactRegex = (
  value: string
): RegExp => {
  return new RegExp(
    `^${escapeRegex(value)}$`,
    "i"
  );
};

// =====================================
// Check Duplicate Recycling Center
// =====================================

const checkDuplicateRecyclingCenter = async (
  name: string,
  city: string,
  address: string,
  excludeId?: string
): Promise<void> => {
  const filter: {
    name: RegExp;
    city: RegExp;
    address: RegExp;
    _id?: {
      $ne: Types.ObjectId;
    };
  } = {
    name: createExactRegex(name),
    city: createExactRegex(city),
    address: createExactRegex(address),
  };

  // Exclude the current center during update
  if (excludeId !== undefined) {
    filter._id = {
      $ne: new Types.ObjectId(excludeId),
    };
  }

  const duplicateCenter =
    await RecyclingCenter.exists(filter);

  if (duplicateCenter) {
    throw new AppError(
      409,
      "A recycling center with this name, city and address already exists"
    );
  }
};

// =====================================
// Validate Accepted Waste Categories
// =====================================

const validateAcceptedCategories = async (
  categoryIds: string[],
  existingCategoryIds: Types.ObjectId[] = []
): Promise<Types.ObjectId[]> => {
  // Allow an empty category configuration
  if (categoryIds.length === 0) {
    return [];
  }

  // Convert validated strings to ObjectIds
  const objectIds = categoryIds.map(
    (categoryId) =>
      new Types.ObjectId(categoryId)
  );

  // Retrieve all submitted categories
  const categories = await WasteCategory
    .find({
      _id: {
        $in: objectIds,
      },
    })
    .select("_id isActive")
    .lean()
    .exec();

  // Create a category lookup map
  const categoryMap = new Map(
    categories.map((category) => [
      category._id.toString(),
      category,
    ])
  );

  // Identify categories that are already assigned
  const existingCategorySet = new Set(
    existingCategoryIds.map(
      (categoryId) => categoryId.toString()
    )
  );

  // Validate every submitted category
  for (const categoryId of objectIds) {
    const id = categoryId.toString();

    const category = categoryMap.get(id);

    // Category must exist
    if (!category) {
      throw new AppError(
        400,
        `Waste category not found: ${id}`
      );
    }

    // Prevent newly assigned inactive categories
    if (
      !category.isActive &&
      !existingCategorySet.has(id)
    ) {
      throw new AppError(
        400,
        `Inactive waste category cannot be assigned: ${id}`
      );
    }
  }

  return objectIds;
};

// =====================================
// Create Recycling Center
// =====================================

const createRecyclingCenter = async (
  payload: CreateRecyclingCenterInput,
  createdBy: string
) => {
  // Prevent duplicate recycling centers
  await checkDuplicateRecyclingCenter(
    payload.name,
    payload.city,
    payload.address
  );

  // Validate accepted waste categories
  const acceptedCategories =
    await validateAcceptedCategories(
      payload.acceptedCategories
    );

  // Create recycling center
  const recyclingCenter =
    await RecyclingCenter.create({
      ...payload,
      acceptedCategories,
      createdBy,
    });

  return recyclingCenter;
};

// =====================================
// Shared Recycling Center Listing Logic
// =====================================

const getPaginatedRecyclingCenters = async (
  query:
    | ActiveRecyclingCenterQuery
    | AdminRecyclingCenterQuery,
  activeOnly: boolean
) => {
  const {
    search,
    city,
    categoryId,
    page,
    limit,
    sortBy,
    sortOrder,
  } = query;

  const skip = (page - 1) * limit;

  // Build database filters
  const filter: {
    isActive?: boolean;
    city?: RegExp;
    acceptedCategories?: Types.ObjectId;
    $or?: Array<Record<string, RegExp>>;
  } = {};

  // Enforce active-only filtering
  if (activeOnly) {
    filter.isActive = true;
  } else if (
    "isActive" in query &&
    query.isActive !== undefined
  ) {
    filter.isActive = query.isActive;
  }

  // Filter by exact city name
  if (city) {
    filter.city = createExactRegex(city);
  }

  // Filter by accepted waste category
  if (categoryId) {
    filter.acceptedCategories =
      new Types.ObjectId(categoryId);
  }

  // Search name, address and city
  if (search) {
    const searchRegex = new RegExp(
      escapeRegex(search),
      "i"
    );

    filter.$or = [
      {
        name: searchRegex,
      },
      {
        address: searchRegex,
      },
      {
        city: searchRegex,
      },
    ];
  }

  // Build sorting options
  const sortDirection: 1 | -1 =
    sortOrder === "asc" ? 1 : -1;

  const sortOptions: Record<string, 1 | -1> = {
    [sortBy]: sortDirection,
    _id: 1,
  };

  // Prepare recycling center query
  const centerQuery = RecyclingCenter
    .find(filter)
    .sort(sortOptions)
    .skip(skip)
    .limit(limit);

  // Hide internal creator ID from active listings
  if (activeOnly) {
    centerQuery.select(ACTIVE_PROJECTION);
  }

  // Execute listing and count queries concurrently
  const [centers, total] = await Promise.all([
    centerQuery.lean().exec(),

    RecyclingCenter
      .countDocuments(filter)
      .exec(),
  ]);

  // Generate pagination metadata
  const meta: IPaginationMeta = {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };

  return {
    data: centers,
    meta,
  };
};

// =====================================
// Get Active Recycling Centers
// =====================================

const getActiveRecyclingCenters = async (
  query: ActiveRecyclingCenterQuery
) => {
  return getPaginatedRecyclingCenters(
    query,
    true
  );
};

// =====================================
// Get Active Recycling Center By ID
// =====================================

const getActiveRecyclingCenterById = async (
  id: string
) => {
  const recyclingCenter = await RecyclingCenter
    .findOne({
      _id: id,
      isActive: true,
    })
    .select(ACTIVE_PROJECTION)
    .lean()
    .exec();

  if (!recyclingCenter) {
    throw new AppError(
      404,
      "Recycling center not found"
    );
  }

  return recyclingCenter;
};

// =====================================
// Admin: Get All Recycling Centers
// =====================================

const getAllRecyclingCenters = async (
  query: AdminRecyclingCenterQuery
) => {
  return getPaginatedRecyclingCenters(
    query,
    false
  );
};

// =====================================
// Admin: Get Recycling Center By ID
// =====================================

const getRecyclingCenterById = async (
  id: string
) => {
  const recyclingCenter = await RecyclingCenter
    .findById(id)
    .lean()
    .exec();

  if (!recyclingCenter) {
    throw new AppError(
      404,
      "Recycling center not found"
    );
  }

  return recyclingCenter;
};

// =====================================
// Update Recycling Center
// =====================================

const updateRecyclingCenter = async (
  id: string,
  payload: UpdateRecyclingCenterInput
) => {
  // Check whether recycling center exists
  const existingCenter =
    await RecyclingCenter.findById(id);

  if (!existingCenter) {
    throw new AppError(
      404,
      "Recycling center not found"
    );
  }

  // Determine the next identity values
  const nextName =
    payload.name ?? existingCenter.name;

  const nextCity =
    payload.city ?? existingCenter.city;

  const nextAddress =
    payload.address ?? existingCenter.address;

  // Prevent duplicate center identity
  if (
    payload.name !== undefined ||
    payload.city !== undefined ||
    payload.address !== undefined
  ) {
    await checkDuplicateRecyclingCenter(
      nextName,
      nextCity,
      nextAddress,
      id
    );
  }

  // Separate category IDs from other fields
  const {
    acceptedCategories,
    ...otherFields
  } = payload;

  // Prepare update data
  const updateData: Omit<
    UpdateRecyclingCenterInput,
    "acceptedCategories"
  > & {
    acceptedCategories?: Types.ObjectId[];
  } = {
    ...otherFields,
  };

  // Validate categories only when provided
  if (acceptedCategories !== undefined) {
    updateData.acceptedCategories =
      await validateAcceptedCategories(
        acceptedCategories,
        existingCenter.acceptedCategories
      );
  }

  // Update recycling center
  const updatedCenter =
    await RecyclingCenter.findByIdAndUpdate(
      id,
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    );

  if (!updatedCenter) {
    throw new AppError(
      404,
      "Recycling center not found"
    );
  }

  return updatedCenter;
};

// =====================================
// Delete or Deactivate Recycling Center
// =====================================

// =====================================
// Delete or Deactivate Recycling Center
// =====================================

const deleteRecyclingCenter = async (
  id: string
) => {
  return withTransaction(
    async (session) => {
      // Acquire a write lock before
      // checking collection references.

      const existingCenter =
        await lockRecyclingCenter(
          id,

          session
        );

      if (!existingCenter) {
        throw new AppError(
          404,
          "Recycling center not found"
        );
      }

      // Check collection references
      // using the same transaction.

      const referencedRequest =
        await CollectionRequest
          .exists({
            "items.recycling.recyclingCenterId":
              existingCenter._id,
          })
          .session(session)
          .exec();

      // Preserve referenced centers.

      if (referencedRequest) {
        const deactivatedCenter =
          await RecyclingCenter
            .findByIdAndUpdate(
              existingCenter._id,

              {
                $set: {
                  isActive: false,
                },
              },

              {
                returnDocument: "after",

                runValidators: true,

                session,
              }
            );

        if (!deactivatedCenter) {
          throw new AppError(
            404,
            "Recycling center not found"
          );
        }

        return {
          action: "deactivated" as const,

          message:
            "Recycling center is used in collection requests and has been deactivated",

          data: deactivatedCenter,
        };
      }

      // Permanently delete only
      // unreferenced recycling centers.

      const deletedCenter =
        await RecyclingCenter
          .findByIdAndDelete(
            existingCenter._id,

            {
              session,
            }
          );

      if (!deletedCenter) {
        throw new AppError(
          404,
          "Recycling center not found"
        );
      }

      return {
        action: "deleted" as const,

        message:
          "Recycling center deleted successfully",

        data: deletedCenter,
      };
    }
  );
};

// =====================================
// Export Recycling Center Service
// =====================================

export const RecyclingCenterService = {
  createRecyclingCenter,
  getActiveRecyclingCenters,
  getActiveRecyclingCenterById,
  getAllRecyclingCenters,
  getRecyclingCenterById,
  updateRecyclingCenter,
  deleteRecyclingCenter,
};