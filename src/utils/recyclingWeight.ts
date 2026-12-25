import AppError from "./AppError.js";

// =====================================
// Recycling Weight Configuration
// =====================================

const WEIGHT_SCALE = 100;

const MAX_WEIGHT_PER_ITEM = 10000;

const PRECISION_TOLERANCE = 1e-7;

// =====================================
// Convert Kilograms To Integer Units
// =====================================

const toWeightUnits = (
  weight: number
): number => {
  if (
    !Number.isFinite(weight) ||
    weight < 0 ||
    weight > MAX_WEIGHT_PER_ITEM
  ) {
    throw new AppError(
      400,
      "Invalid waste weight"
    );
  }

  const scaledWeight =
    weight * WEIGHT_SCALE;

  const roundedWeight =
    Math.round(scaledWeight);

  if (
    Math.abs(
      scaledWeight - roundedWeight
    ) >= PRECISION_TOLERANCE
  ) {
    throw new AppError(
      400,
      "Weight cannot contain more than two decimal places"
    );
  }

  return roundedWeight;
};

// =====================================
// Convert Integer Units To Kilograms
// =====================================

const fromWeightUnits = (
  units: number
): number => {
  if (
    !Number.isSafeInteger(units) ||
    units < 0
  ) {
    throw new AppError(
      400,
      "Invalid waste weight units"
    );
  }

  return units / WEIGHT_SCALE;
};

// =====================================
// Validate Recycling Weight Balance
// =====================================

const validateWeightBalance = (
  actualWeight: number,

  recyclableWeight: number,

  nonRecyclableWeight: number
): void => {
  const actualUnits =
    toWeightUnits(actualWeight);

  const recyclableUnits =
    toWeightUnits(recyclableWeight);

  const nonRecyclableUnits =
    toWeightUnits(nonRecyclableWeight);

  if (
    recyclableUnits +
      nonRecyclableUnits !==
    actualUnits
  ) {
    throw new AppError(
      400,
      "Recyclable and non-recyclable weights must equal the actual collected weight"
    );
  }
};

// =====================================
// Export Recycling Weight Utility
// =====================================

export const RecyclingWeight = {
  toWeightUnits,

  fromWeightUnits,

  validateWeightBalance,
};