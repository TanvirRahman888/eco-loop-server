export const PICKUP_TIME_SLOTS = [
  "08:00-10:00",
  "10:00-12:00",
  "12:00-14:00",
  "14:00-16:00",
  "16:00-18:00",
] as const;

export type PickupTimeSlot =
  (typeof PICKUP_TIME_SLOTS)[number];