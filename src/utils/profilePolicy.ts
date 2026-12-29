
const BANGLADESH_PHONE_PATTERN =
  /^(?:\+880|880|0)1[3-9]\d{8}$/;

// =====================================
// Profile Name Validation
// =====================================

const isValidName = (
  value: unknown,
): boolean => {
  if (typeof value !== "string") {
    return false;
  }

  const name = value.trim();

  return (
    name.length >= 2 &&
    name.length <= 100
  );
};

// =====================================
// Profile Phone Validation
// =====================================

const isValidPhone = (
  value: unknown,
): boolean => {
  if (typeof value !== "string") {
    return false;
  }

  const phone = value.trim();

  return (
    phone === "" ||
    (
      phone.length <= 14 &&
      BANGLADESH_PHONE_PATTERN.test(phone)
    )
  );
};

// =====================================
// Profile Image Validation
// =====================================

const isValidImage = (
  value: unknown,
): boolean => {
  if (value === null) {
    return true;
  }

  if (typeof value !== "string") {
    return false;
  }

  const image = value.trim();

  if (image === "") {
    return true;
  }

  if (image.length > 2048) {
    return false;
  }

  try {
    const url = new URL(image);

    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );

  } catch {
    return false;
  }
};

// =====================================
// Profile Validation Errors
// =====================================

const getErrors = (
  value: unknown,
): string[] => {
  const errors: string[] = [];

  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return [
      "Invalid profile information.",
    ];
  }

  const data =
    value as Record<string, unknown>;

  if (
    data.name !== undefined &&
    !isValidName(data.name)
  ) {
    errors.push(
      "Name must contain between 2 and 100 characters.",
    );
  }

  if (
    data.phone !== undefined &&
    !isValidPhone(data.phone)
  ) {
    errors.push(
      "Enter a valid Bangladesh mobile number.",
    );
  }

  if (
    data.image !== undefined &&
    !isValidImage(data.image)
  ) {
    errors.push(
      "Enter a valid HTTPS profile image URL.",
    );
  }

  return errors;
};

// =====================================
// Export Profile Policy
// =====================================

export const ProfilePolicy =
  Object.freeze({
    isValidName,

    isValidPhone,

    isValidImage,

    getErrors,
  });
