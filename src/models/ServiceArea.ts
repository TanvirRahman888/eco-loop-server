import { Schema, model } from "mongoose";

import type {
  IServiceArea,
} from "../interfaces/serviceArea.interface.js";

const serviceAreaSchema = new Schema<IServiceArea>(
  {
    name: {
      type: String,
      required: [true, "Area name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    city: {
      type: String,
      required: [true, "City or district is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: 1000,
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
    collection: "service_areas",
    versionKey: false,
  }
);

// Prevent duplicate areas within the same city
serviceAreaSchema.index(
  {
    name: 1,
    city: 1,
  },
  {
    unique: true,

    collation: {
      locale: "en",
      strength: 2,
    },
  }
);

// Optimize active service area queries
serviceAreaSchema.index({
  isActive: 1,
  city: 1,
});

const ServiceArea = model<IServiceArea>(
  "ServiceArea",
  serviceAreaSchema
);

export default ServiceArea;