
export const PASSWORD_POLICY = Object.freeze({
  MIN_LENGTH: 8,

  MAX_LENGTH: 128,
});

// =====================================
// Password Policy Validation
// =====================================

export function getPasswordPolicyErrors(
  password: unknown,
): string[] {
  if (typeof password !== "string") {
    return [
      "Password is required.",
    ];
  }

  const errors: string[] = [];

  if (
    password.length <
    PASSWORD_POLICY.MIN_LENGTH
  ) {
    errors.push(
      "Password must contain at least 8 characters.",
    );
  }

  if (
    password.length >
    PASSWORD_POLICY.MAX_LENGTH
  ) {
    errors.push(
      "Password cannot exceed 128 characters.",
    );
  }

  if (!/[A-Z]/.test(password)) {
    errors.push(
      "Password must contain at least one uppercase letter.",
    );
  }

  if (!/[a-z]/.test(password)) {
    errors.push(
      "Password must contain at least one lowercase letter.",
    );
  }

  if (!/[0-9]/.test(password)) {
    errors.push(
      "Password must contain at least one number.",
    );
  }

  if (!/[^A-Za-z0-9\s]/.test(password)) {
    errors.push(
      "Password must contain at least one special character.",
    );
  }

  return errors;
}

// =====================================
// Password Policy Check
// =====================================

export function isPasswordPolicyValid(
  password: unknown,
): boolean {
  return (
    getPasswordPolicyErrors(password)
      .length === 0
  );
}
