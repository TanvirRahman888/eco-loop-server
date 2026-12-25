
import AppError from "./AppError.js";

// =====================================
// Gateway Failure Classifications
// =====================================

export const SSL_COMMERZ_ERROR_CLASSIFICATION = {
  NOT_DISPATCHED:
    "NOT_DISPATCHED",

  DEFINITIVE_REJECTION:
    "DEFINITIVE_REJECTION",

  UNCERTAIN_OUTCOME:
    "UNCERTAIN_OUTCOME",
} as const;

// =====================================
// Gateway Failure Classification Type
// =====================================

export type SSLCommerzErrorClassification =
  (typeof SSL_COMMERZ_ERROR_CLASSIFICATION)[
    keyof typeof SSL_COMMERZ_ERROR_CLASSIFICATION
  ];

// =====================================
// Specialized SSLCOMMERZ Error
// =====================================

class SSLCommerzError extends AppError {
  public readonly classification:
    SSLCommerzErrorClassification;

  constructor(
    statusCode: number,
    message: string,
    classification: SSLCommerzErrorClassification
  ) {
    super(statusCode, message);

    this.name = "SSLCommerzError";

    this.classification = classification;
  }

  // =====================================
  // Determine Whether Reservation
  // Can Be Safely Released
  // =====================================

  public get canReleaseReservation(): boolean {
    // Only confirmed pre-dispatch failures
    // can currently release a reservation.
    //
    // Gateway rejection alone does not
    // establish irreversible session closure.

    return (
      this.classification ===
      SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
    );
  }
}

// =====================================
// Export Specialized Gateway Error
// =====================================

export default SSLCommerzError;
