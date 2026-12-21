const ONE_DAY = 60 * 60 * 24;

export const SESSION_CONFIG = {
  EXPIRES_IN: ONE_DAY * 7,

  UPDATE_AGE: ONE_DAY,

  FRESH_AGE: ONE_DAY,

  COOKIE_PREFIX: "ecoloop",
} as const;