import mongoose from "mongoose";

import connectDB from "../config/db.js";

import {
  WasteCategory,
  ServiceArea,
  RecyclingCenter,
} from "../models/index.js";

const checkModels = async (): Promise<void> => {
  try {
    await connectDB();

    console.log("\nChecking EcoLoop models...\n");

    // Initialize collections and indexes
    await WasteCategory.init();

    console.log("✓ WasteCategory model initialized");

    await ServiceArea.init();

    console.log("✓ ServiceArea model initialized");

    await RecyclingCenter.init();

    console.log("✓ RecyclingCenter model initialized");

    // =====================================
    // Waste Category Validation
    // =====================================

    console.log("\nTesting WasteCategory...\n");

    const validCategory = new WasteCategory({
      name: "Plastic Waste",
      slug: "plastic-waste",

      description: "Recyclable household plastic materials.",

      image: "https://example.com/plastic.jpg",

      examples: ["Plastic bottles", "Plastic containers"],

      pricePerKg: 15,

      createdBy: "test-admin",
    });

    await validCategory.validate();

    console.log("✓ Valid category accepted");

    const invalidCategory = new WasteCategory({
      name: "Invalid Category",
      slug: "invalid-category",
      description: "Invalid category test",
      image: "https://example.com/test.jpg",
      pricePerKg: -10,
      createdBy: "test-admin",
    });

    const categoryError = await invalidCategory
      .validate()
      .then(() => null)
      .catch((error: unknown) => {
        if (error instanceof mongoose.Error.ValidationError) {
          return error;
        }

        throw error;
      });

    if (!categoryError?.errors.pricePerKg) {
      throw new Error("Negative category price was not rejected");
    }

    console.log("✓ Negative category price rejected");

    // =====================================
    // Service Area Validation
    // =====================================

    console.log("\nTesting ServiceArea...\n");

    const validArea = new ServiceArea({
      name: "Dhanmondi",
      city: "Dhaka",

      description: "Residential waste collection service.",

      createdBy: "test-admin",
    });

    await validArea.validate();

    console.log("✓ Valid service area accepted");

    if (validArea.isActive !== true) {
      throw new Error("Service area default status is incorrect");
    }

    console.log("✓ Service area active by default");

    const invalidArea = new ServiceArea({
      name: "Test Area",
      description: "Missing city validation test",
      createdBy: "test-admin",
    });

    const areaError = await invalidArea
      .validate()
      .then(() => null)
      .catch((error: unknown) => {
        if (error instanceof mongoose.Error.ValidationError) {
          return error;
        }

        throw error;
      });

    if (!areaError?.errors.city) {
      throw new Error("Missing service area city was not rejected");
    }

    console.log("✓ Missing city rejected");

    // =====================================
    // Recycling Center Validation
    // =====================================

    console.log("\nTesting RecyclingCenter...\n");

    const validCenter = new RecyclingCenter({
      name: "EcoLoop Test Recycling Center",

      address: "Test Industrial Area",

      city: "Dhaka",

      description: "Temporary schema validation test.",

      acceptedCategories: [validCategory._id],

      createdBy: "test-admin",
    });

    await validCenter.validate();

    console.log("✓ Valid recycling center accepted");

    if (validCenter.isActive !== true) {
      throw new Error("Recycling center default status is incorrect");
    }

    console.log("✓ Recycling center active by default");

    const invalidCenter = new RecyclingCenter({
      name: "Invalid Recycling Center",
      city: "Dhaka",
      createdBy: "test-admin",
    });

    const centerError = await invalidCenter
      .validate()
      .then(() => null)
      .catch((error: unknown) => {
        if (error instanceof mongoose.Error.ValidationError) {
          return error;
        }

        throw error;
      });

    if (!centerError?.errors.address) {
      throw new Error("Missing recycling center address was not rejected");
    }

    console.log("✓ Missing address rejected");

    // =====================================
    // Collection and Index Information
    // =====================================

    console.log("\nDatabase collections:\n");

    const categoryIndexes = await WasteCategory.collection.indexes();

    const areaIndexes = await ServiceArea.collection.indexes();

    const centerIndexes = await RecyclingCenter.collection.indexes();

    console.log(`WasteCategory: ${WasteCategory.collection.name}`);

    console.log(`Indexes: ${categoryIndexes.length}\n`);

    console.log(`ServiceArea: ${ServiceArea.collection.name}`);

    console.log(`Indexes: ${areaIndexes.length}\n`);

    console.log(`RecyclingCenter: ${RecyclingCenter.collection.name}`);

    console.log(`Indexes: ${centerIndexes.length}\n`);

    console.log("All model checks passed!");
  } catch (error: unknown) {
    console.error("Model check failed:", error);

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();

    console.log("MongoDB connection closed");
  }
};

void checkModels();
