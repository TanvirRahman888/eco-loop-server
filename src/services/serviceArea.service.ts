
import { Types } from "mongoose";

import ServiceArea from "../models/ServiceArea.js";
import CollectionRequest from "../models/CollectionRequest.js";

import AppError from "../utils/AppError.js";

import type {
  CreateServiceAreaInput,
  UpdateServiceAreaInput,
  PublicServiceAreaQuery,
  AdminServiceAreaQuery,
} from "../validations/serviceArea.validation.js";

// =====================================
// Service Area Filter Type
// =====================================

type ServiceAreaFilter = {
  _id?: {
    $ne: Types.ObjectId;
  };

  name?: string;
  city?: string | RegExp;
  isActive?: boolean;

  $or?: Array<
    | { name: RegExp }
    | { city: RegExp }
    | { description: RegExp }
  >;
};

// =====================================
// Case-Insensitive Collation
// =====================================

const CASE_INSENSITIVE_COLLATION = {
  locale: "en",
  strength: 2,
};

// =====================================
// Public Projection
// =====================================

const PUBLIC_PROJECTION = "-createdBy";

// =====================================
// Escape Regular Expression
// =====================================

const escapeRegex = (value: string): string => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

// =====================================
// Check Duplicate Service Area
// =====================================

const checkDuplicateServiceArea = async (
  name: string,
  city: string,
  excludeId?: string
): Promise<void> => {
  const filter: ServiceAreaFilter = {
    name,
    city,
  };

  if (excludeId) {
    filter._id = {
      $ne: new Types.ObjectId(excludeId),
    };
  }

  const existingArea = await ServiceArea
    .exists(filter)
    .collation(CASE_INSENSITIVE_COLLATION);

  if (existingArea) {
    throw new AppError(
      409,
      "A service area with this name already exists in this city"
    );
  }
};

// =====================================
// Build Service Area Filters
// =====================================

const buildServiceAreaFilter = (
  query: PublicServiceAreaQuery | AdminServiceAreaQuery,
  publicOnly: boolean
): ServiceAreaFilter => {
  const filter: ServiceAreaFilter = {};

  // Public users can only access active areas
  if (publicOnly) {
    filter.isActive = true;
  } else if (
    "isActive" in query &&
    typeof query.isActive === "boolean"
  ) {
    filter.isActive = query.isActive;
  }

  // Search across name, city and description
  if (query.search) {
    const searchRegex = new RegExp(
      escapeRegex(query.search),
      "i"
    );

    filter.$or = [
      { name: searchRegex },
      { city: searchRegex },
      { description: searchRegex },
    ];
  }

  // Exact case-insensitive city filtering
  if (query.city) {
    filter.city = new RegExp(
      `^${escapeRegex(query.city)}$`,
      "i"
    );
  }

  return filter;
};

// =====================================
// Create Service Area
// =====================================

const createServiceArea = async (
  payload: CreateServiceAreaInput,
  createdBy: string
) => {
  await checkDuplicateServiceArea(
    payload.name,
    payload.city
  );

  const serviceArea = await ServiceArea.create({
    name: payload.name,
    city: payload.city,
    description: payload.description,
    isActive: payload.isActive,
    createdBy,
  });

  return serviceArea;
};

// =====================================
// Get Paginated Service Areas
// =====================================

const getPaginatedServiceAreas = async (
  query: PublicServiceAreaQuery | AdminServiceAreaQuery,
  publicOnly: boolean
) => {
  const {
    page,
    limit,
    sortBy,
    sortOrder,
  } = query;

  const skip = (page - 1) * limit;

  if (!Number.isSafeInteger(skip)) {
    throw new AppError(
      400,
      "Pagination offset is too large"
    );
  }

  const filter = buildServiceAreaFilter(
    query,
    publicOnly
  );

  const sortDirection: 1 | -1 =
    sortOrder === "asc" ? 1 : -1;

  const sortOptions: Record<string, 1 | -1> = {
    [sortBy]: sortDirection,
    _id: sortDirection,
  };

  const serviceAreaQuery = ServiceArea
    .find(filter)
    .collation(CASE_INSENSITIVE_COLLATION)
    .sort(sortOptions)
    .skip(skip)
    .limit(limit);

  if (publicOnly) {
    serviceAreaQuery.select(PUBLIC_PROJECTION);
  }

  const [data, total] = await Promise.all([
    serviceAreaQuery.lean().exec(),

    ServiceArea
      .countDocuments(filter)
      .collation(CASE_INSENSITIVE_COLLATION)
      .exec(),
  ]);

  return {
    data,

    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// =====================================
// Get Public Service Areas
// =====================================

const getPublicServiceAreas = async (
  query: PublicServiceAreaQuery
) => {
  return getPaginatedServiceAreas(
    query,
    true
  );
};

// =====================================
// Get Public Service Area By ID
// =====================================

const getPublicServiceAreaById = async (
  id: string
) => {
  const serviceArea = await ServiceArea
    .findOne({
      _id: id,
      isActive: true,
    })
    .select(PUBLIC_PROJECTION)
    .lean()
    .exec();

  if (!serviceArea) {
    throw new AppError(
      404,
      "Service area not found"
    );
  }

  return serviceArea;
};

// =====================================
// Admin: Get All Service Areas
// =====================================

const getAllServiceAreas = async (
  query: AdminServiceAreaQuery
) => {
  return getPaginatedServiceAreas(
    query,
    false
  );
};

// =====================================
// Admin: Get Service Area By ID
// =====================================

const getServiceAreaById = async (
  id: string
) => {
  const serviceArea = await ServiceArea
    .findById(id)
    .lean()
    .exec();

  if (!serviceArea) {
    throw new AppError(
      404,
      "Service area not found"
    );
  }

  return serviceArea;
};

// =====================================
// Update Service Area
// =====================================

const updateServiceArea = async (
  id: string,
  payload: UpdateServiceAreaInput
) => {
  const existingArea = await ServiceArea.findById(id);

  if (!existingArea) {
    throw new AppError(
      404,
      "Service area not found"
    );
  }

  const nextName =
    payload.name ?? existingArea.name;

  const nextCity =
    payload.city ?? existingArea.city;

  // Check duplicate name and city combination
  if (
    payload.name !== undefined ||
    payload.city !== undefined
  ) {
    await checkDuplicateServiceArea(
      nextName,
      nextCity,
      id
    );
  }

  const updatedArea = await ServiceArea.findByIdAndUpdate(
    id,
    {
      $set: payload,
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedArea) {
    throw new AppError(
      404,
      "Service area not found"
    );
  }

  return updatedArea;
};

// =====================================
// Delete or Deactivate Service Area
// =====================================

const deleteServiceArea = async (
  id: string
) => {
  const existingArea = await ServiceArea.findById(id);

  if (!existingArea) {
    throw new AppError(
      404,
      "Service area not found"
    );
  }

  // Check whether any collection request
  // references this service area
  const referencedRequest = await CollectionRequest.exists({
    "pickup.areaId": existingArea._id,
  });

  // Preserve referenced service areas
  if (referencedRequest) {
    const deactivatedArea =
      await ServiceArea.findByIdAndUpdate(
        id,
        {
          $set: {
            isActive: false,
          },
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!deactivatedArea) {
      throw new AppError(
        404,
        "Service area not found"
      );
    }

    return {
      action: "deactivated" as const,
      data: deactivatedArea,
    };
  }

  // Permanently delete unused service areas
  const deletedArea =
    await ServiceArea.findByIdAndDelete(id);

  if (!deletedArea) {
    throw new AppError(
      404,
      "Service area not found"
    );
  }

  return {
    action: "deleted" as const,
    data: deletedArea,
  };
};

// =====================================
// Export Service Area Service
// =====================================

export const ServiceAreaService = {
  createServiceArea,
  getPublicServiceAreas,
  getPublicServiceAreaById,
  getAllServiceAreas,
  getServiceAreaById,
  updateServiceArea,
  deleteServiceArea,
};
