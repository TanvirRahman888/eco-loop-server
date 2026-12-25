// =====================================
// Normalize Session Generation
// =====================================

export const normalizeSessionGeneration = (
  value: unknown
): number | null => {
  // Backward compatibility for existing
  // accounts and sessions.

  if (value === undefined) {
    return 0;
  }

  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return null;
  }

  return value;
};