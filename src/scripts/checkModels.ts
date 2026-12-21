import mongoose from "mongoose";

import connectDB from "../config/db.js";

import WasteCategory from "../models/WasteCategory.js";

const checkModels = async (): Promise<void> => {
  try {
    await connectDB();

    console.log("\nChecking EcoLoop models...\n");

    // Initialize collection and indexes
    await WasteCategory.init();

    console.log("✓ WasteCategory model initialized");

    // Valid category
    const validCategory = new WasteCategory({
      name: "Plastic Waste",

      slug: "plastic-waste",

      description:
        "Recyclable household plastic materials.",

      image: "https://example.com/plastic.jpg",

      examples: [
        "Plastic bottles",
        "Plastic containers",
      ],

      pricePerKg: 15,

      createdBy: "test-admin",
    });

    await validCategory.validate();

    console.log("✓ Valid category accepted");

    // Invalid category
    const invalidCategory = new WasteCategory({
      name: "Invalid Category",

      slug: "invalid-category",

      description: "Invalid category test",

      image: "https://example.com/test.jpg",

      pricePerKg: -10,

      createdBy: "test-admin",
    });

    const validationError =
      invalidCategory.validateSync();

    if (!validationError?.errors.pricePerKg) {
      throw new Error(
        "Negative category price was not rejected"
      );
    }

    console.log("✓ Negative price rejected");

    console.log("\nAll model checks passed!");
  } catch (error: unknown) {
    console.error("Model check failed:", error);

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();

    console.log("MongoDB connection closed");
  }
};

void checkModels();