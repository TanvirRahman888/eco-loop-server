
import WasteCategory from "../models/WasteCategory.js";
import CollectionRequest from "../models/CollectionRequest.js";

import AppError from "../utils/AppError.js";

import type {
  IPaginationMeta,
} from "../interfaces/response.interface.js";

import type {
  CreateWasteCategoryInput,
  UpdateWasteCategoryInput,
  PublicCategoryQuery,
  AdminCategoryQuery,
} from "../validations/wasteCategory.validation.js";

// =====================================
// Generate Category Slug
// =====================================

const generateSlug = (name: string): string => {
  const slug = name
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

  if (!slug) {
    throw new AppError(
      400,
      "Category name cannot generate a valid slug"
    );
  }

  return slug;
};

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
// Create Waste Category
// =====================================

const createWasteCategory = async (
  payload: CreateWasteCategoryInput,
  createdBy: string
) => {
  const slug = generateSlug(payload.name);

  // Check for duplicate category
  const existingCategory = await WasteCategory.exists({
    slug,
  });

  if (existingCategory) {
    throw new AppError(
      409,
      "A waste category with this name or slug already exists"
    );
  }

  // Create category
  const category = await WasteCategory.create({
    ...payload,
    slug,
    createdBy,
  });

  return category;
};

// =====================================
// Shared Category Listing Logic
// =====================================

const listWasteCategories = async (
  query: PublicCategoryQuery | AdminCategoryQuery,
  isActive?: boolean,
  publicOnly = false
) => {
  const {
    search,
    page,
    limit,
    sortBy,
    sortOrder,
  } = query;

  const skip = (page - 1) * limit;

  // Build database filters
  const filter: {
    isActive?: boolean;
    $or?: Array<Record<string, RegExp>>;
  } = {};

  // Filter by active status
  if (isActive !== undefined) {
    filter.isActive = isActive;
  }

  // Search category name, description and examples
  if (search) {
    const searchRegex = new RegExp(
      escapeRegex(search),
      "i"
    );

    filter.$or = [
      { name: searchRegex },
      { description: searchRegex },
      { examples: searchRegex },
    ];
  }

  // Build sorting options
  const sortDirection: 1 | -1 =
    sortOrder === "asc" ? 1 : -1;

  const sortOptions: Record<string, 1 | -1> = {
    [sortBy]: sortDirection,
    _id: 1,
  };

  // Prepare database query
  const categoryQuery = WasteCategory.find(filter)
    .sort(sortOptions)
    .skip(skip)
    .limit(limit);

  // Hide internal fields from public responses
  if (publicOnly) {
    categoryQuery.select(
      "-createdBy -imagePublicId"
    );
  }

  // Execute database queries concurrently
  const [categories, total] = await Promise.all([
    categoryQuery.lean().exec(),

    WasteCategory.countDocuments(filter).exec(),
  ]);

  // Generate pagination metadata
  const meta: IPaginationMeta = {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };

  return {
    data: categories,
    meta,
  };
};

// =====================================
// Get Public Waste Categories
// =====================================

const getPublicWasteCategories = async (
  query: PublicCategoryQuery
) => {
  return listWasteCategories(
    query,
    true,
    true
  );
};

// =====================================
// Get Public Waste Category By ID
// =====================================

const getPublicWasteCategoryById = async (
  id: string
) => {
  const category = await WasteCategory.findOne({
    _id: id,
    isActive: true,
  })
    .select("-createdBy -imagePublicId")
    .lean()
    .exec();

  if (!category) {
    throw new AppError(
      404,
      "Waste category not found"
    );
  }

  return category;
};

// =====================================
// Get All Waste Categories (Admin)
// =====================================

const getAllWasteCategories = async (
  query: AdminCategoryQuery
) => {
  return listWasteCategories(
    query,
    query.isActive
  );
};

// =====================================
// Get Waste Category By ID (Admin)
// =====================================

const getWasteCategoryById = async (
  id: string
) => {
  const category = await WasteCategory.findById(id)
    .lean()
    .exec();

  if (!category) {
    throw new AppError(
      404,
      "Waste category not found"
    );
  }

  return category;
};

// =====================================
// Update Waste Category
// =====================================

const updateWasteCategory = async (
  id: string,
  payload: UpdateWasteCategoryInput
) => {
  // Check whether category exists
  const existingCategory =
    await WasteCategory.findById(id);

  if (!existingCategory) {
    throw new AppError(
      404,
      "Waste category not found"
    );
  }

  // Prepare update data
  const updateData: UpdateWasteCategoryInput & {
    slug?: string;
  } = {
    ...payload,
  };

  // Generate a new slug when name changes
  if (payload.name !== undefined) {
    const slug = generateSlug(payload.name);

    // Prevent duplicate category names/slugs
    const duplicateCategory =
      await WasteCategory.exists({
        slug,

        _id: {
          $ne: id,
        },
      });

    if (duplicateCategory) {
      throw new AppError(
        409,
        "A waste category with this name or slug already exists"
      );
    }

    updateData.slug = slug;
  }

  // Update category
  const updatedCategory =
    await WasteCategory.findByIdAndUpdate(
      id,
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    );

  if (!updatedCategory) {
    throw new AppError(
      404,
      "Waste category not found"
    );
  }

  return updatedCategory;
};

// =====================================
// Delete or Deactivate Waste Category
// =====================================

const deleteWasteCategory = async (
  id: string
) => {
  // Check whether category exists
  const category =
    await WasteCategory.findById(id);

  if (!category) {
    throw new AppError(
      404,
      "Waste category not found"
    );
  }

  // Check whether category is referenced
  // by any existing collection request
  const existingRequest =
    await CollectionRequest.exists({
      "items.categoryId": category._id,
    });

  // Deactivate referenced category
  if (existingRequest) {
    const deactivatedCategory =
      await WasteCategory.findByIdAndUpdate(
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

    if (!deactivatedCategory) {
      throw new AppError(
        404,
        "Waste category not found"
      );
    }

    return {
      action: "deactivated" as const,

      message:
        "Waste category is used in collection requests and has been deactivated",

      data: deactivatedCategory,
    };
  }

  // Permanently delete unused category
  const deletedCategory =
    await WasteCategory.findByIdAndDelete(id);

  if (!deletedCategory) {
    throw new AppError(
      404,
      "Waste category not found"
    );
  }

  return {
    action: "deleted" as const,

    message:
      "Waste category deleted successfully",

    data: deletedCategory,
  };
};

// =====================================
// Export Waste Category Service
// =====================================

export const WasteCategoryService = {
  createWasteCategory,
  getPublicWasteCategories,
  getPublicWasteCategoryById,
  getAllWasteCategories,
  getWasteCategoryById,
  updateWasteCategory,
  deleteWasteCategory,
};
