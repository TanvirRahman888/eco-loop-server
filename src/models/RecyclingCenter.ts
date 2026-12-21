import { Schema, model } from "mongoose";

import type {
  IRecyclingCenter,
} from "../interfaces/recyclingCenter.interface.js";

const recyclingCenterSchema =
  new Schema<IRecyclingCenter>(
    {
      name: {
        type: String,
        required: [
          true,
          "Recycling center name is required",
        ],
        trim: true,
        minlength: 2,
        maxlength: 150,
      },

      address: {
        type: String,
        required: [true, "Address is required"],
        trim: true,
        maxlength: 500,
      },

      city: {
        type: String,
        required: [true, "City is required"],
        trim: true,
        maxlength: 100,
      },

      phone: {
        type: String,
        trim: true,
        maxlength: 30,
        default: "",
      },

      email: {
        type: String,
        trim: true,
        lowercase: true,
        maxlength: 254,
        default: "",
      },

      description: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: "",
      },

      acceptedCategories: {
        type: [
          {
            type: Schema.Types.ObjectId,
            ref: "WasteCategory",
          },
        ],

        default: [],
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
      collection: "recycling_centers",
      versionKey: false,
    }
  );

// Optimize active recycling center queries
recyclingCenterSchema.index({
  isActive: 1,
  city: 1,
});

// Optimize category-based center filtering
recyclingCenterSchema.index({
  acceptedCategories: 1,
});

const RecyclingCenter = model<IRecyclingCenter>(
  "RecyclingCenter",
  recyclingCenterSchema
);

export default RecyclingCenter;