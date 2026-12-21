import { Schema, model } from "mongoose";

import type {
  IWasteCategory,
} from "../interfaces/wasteCategory.interface.js";

const wasteCategorySchema =
  new Schema<IWasteCategory>(
    {
      name: {
        type: String,
        required: [true, "Category name is required"],
        trim: true,
        minlength: 2,
        maxlength: 100,
      },

      slug: {
        type: String,
        required: [true, "Category slug is required"],
        unique: true,
        lowercase: true,
        trim: true,
      },

      description: {
        type: String,
        required: [true, "Description is required"],
        trim: true,
        maxlength: 2000,
      },

      image: {
        type: String,
        required: [true, "Category image is required"],
        trim: true,
      },

      imagePublicId: {
        type: String,
        default: null,
      },

      examples: {
        type: [
          {
            type: String,
            trim: true,
          },
        ],
        default: [],
      },

      pricePerKg: {
        type: Number,
        required: [true, "Price per kg is required"],
        min: [0, "Price cannot be negative"],

        validate: {
          validator: Number.isFinite,
          message: "Price must be a finite number",
        },
      },

      isActive: {
        type: Boolean,
        default: true,
      },

      createdBy: {
        type: String,
        required: [true, "Creator ID is required"],
      },
    },

    {
      timestamps: true,
      collection: "waste_categories",
      versionKey: false,
    }
  );

// Optimize public category queries
wasteCategorySchema.index({
  isActive: 1,
  name: 1,
});

const WasteCategory = model<IWasteCategory>(
  "WasteCategory",
  wasteCategorySchema
);

export default WasteCategory;