import AppError from "./AppError.js";

// =====================================
// Calculation Configuration
// =====================================

const MONEY_SCALE = 100;

const WEIGHT_SCALE = 100;

const PRECISION_TOLERANCE = 1e-7;

const MAX_SAFE_INTEGER_BIGINT = BigInt(
  Number.MAX_SAFE_INTEGER
);

// =====================================
// Convert Decimal to Scaled Integer
// =====================================

const toScaledInteger = (
  value: number,
  scale: number,
  fieldName: string
): number => {
  if (
    !Number.isFinite(value) ||
    value < 0
  ) {
    throw new AppError(
      400,
      `${fieldName} must be a finite non-negative number`
    );
  }

  const scaledValue = value * scale;

  const roundedValue =
    Math.round(scaledValue);

  if (
    !Number.isSafeInteger(roundedValue)
  ) {
    throw new AppError(
      400,
      `${fieldName} exceeds the supported calculation range`
    );
  }

  if (
    Math.abs(
      scaledValue - roundedValue
    ) > PRECISION_TOLERANCE
  ) {
    throw new AppError(
      400,
      `${fieldName} cannot contain more than two decimal places`
    );
  }

  return roundedValue;
};

// =====================================
// Convert BigInt to Safe Number
// =====================================

const toSafeNumber = (
  value: bigint,
  fieldName: string
): number => {
  if (
    value < 0n ||
    value > MAX_SAFE_INTEGER_BIGINT
  ) {
    throw new AppError(
      400,
      `${fieldName} exceeds the supported calculation range`
    );
  }

  return Number(value);
};

// =====================================
// Convert BDT to Paisa
// =====================================

const toMinorUnits = (
  amount: number
): number => {
  return toScaledInteger(
    amount,
    MONEY_SCALE,
    "Amount"
  );
};

// =====================================
// Convert Paisa to BDT
// =====================================

const fromMinorUnits = (
  amount: number
): number => {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0
  ) {
    throw new AppError(
      400,
      "Invalid amount in minor units"
    );
  }

  return amount / MONEY_SCALE;
};

// =====================================
// Calculate Individual Waste Item Fee
// =====================================

const calculateItemFee = (
  weight: number,
  pricePerKg: number
): number => {
  const scaledWeight = toScaledInteger(
    weight,
    WEIGHT_SCALE,
    "Weight"
  );

  const scaledPrice = toScaledInteger(
    pricePerKg,
    MONEY_SCALE,
    "Price per kg"
  );

  // Multiply using integer arithmetic
  const numerator =
    BigInt(scaledWeight) *
    BigInt(scaledPrice);

  const denominator =
    BigInt(WEIGHT_SCALE);

  // Round half up to the nearest paisa
  const roundedMinorUnits =
    (
      numerator +
      denominator / 2n
    ) / denominator;

  const minorUnits = toSafeNumber(
    roundedMinorUnits,
    "Item fee"
  );

  return fromMinorUnits(minorUnits);
};

// =====================================
// Calculate Total Weight
// =====================================

const calculateTotalWeight = (
  weights: readonly number[]
): number => {
  const totalScaledWeight =
    weights.reduce(
      (total, weight) => {
        const scaledWeight =
          toScaledInteger(
            weight,
            WEIGHT_SCALE,
            "Weight"
          );

        return (
          total +
          BigInt(scaledWeight)
        );
      },
      0n
    );

  return (
    toSafeNumber(
      totalScaledWeight,
      "Total weight"
    ) / WEIGHT_SCALE
  );
};

// =====================================
// Calculate Total Fee
// =====================================

const calculateTotalFee = (
  fees: readonly number[]
): number => {
  const totalMinorUnits =
    fees.reduce(
      (total, fee) => {
        return (
          total +
          BigInt(toMinorUnits(fee))
        );
      },
      0n
    );

  return fromMinorUnits(
    toSafeNumber(
      totalMinorUnits,
      "Total fee"
    )
  );
};

// =====================================
// Export Collection Fee Utility
// =====================================

export const CollectionFee = {
  toMinorUnits,

  fromMinorUnits,

  calculateItemFee,

  calculateTotalWeight,

  calculateTotalFee,
};