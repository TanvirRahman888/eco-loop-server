import { randomBytes } from "node:crypto";

// =====================================
// Request Number Configuration
// =====================================

const REQUEST_PREFIX = "ECO";

const APPLICATION_TIME_ZONE =
  "Asia/Dhaka";

const RANDOM_BYTE_LENGTH = 6;

// =====================================
// Generate Bangladesh Date Component
// =====================================

const getDateComponent = (
  date: Date
): string => {
  const parts =
    new Intl.DateTimeFormat(
      "en-GB",
      {
        timeZone: APPLICATION_TIME_ZONE,

        year: "numeric",

        month: "2-digit",

        day: "2-digit",
      }
    ).formatToParts(date);

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  if (!year || !month || !day) {
    throw new Error(
      "Unable to generate request date component"
    );
  }

  return `${year}${month}${day}`;
};

// =====================================
// Generate Collection Request Number
// =====================================

const generateRequestNumber = (): string => {
  const dateComponent =
    getDateComponent(new Date());

  const randomComponent =
    randomBytes(RANDOM_BYTE_LENGTH)
      .toString("hex")
      .toUpperCase();

  return (
    `${REQUEST_PREFIX}-` +
    `${dateComponent}-` +
    `${randomComponent}`
  );
};

export default generateRequestNumber;