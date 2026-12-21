import "./env.js";

interface OperatorConfig {
  name: string;
  email: string;
  password: string;
}

export const getOperatorConfig = (): OperatorConfig => {
  const name = process.env.OPERATOR_NAME?.trim();

  const email = process.env.OPERATOR_EMAIL
    ?.trim()
    .toLowerCase();

  const password = process.env.OPERATOR_PASSWORD;

  if (!name) {
    throw new Error(
      "OPERATOR_NAME environment variable is required"
    );
  }

  if (!email) {
    throw new Error(
      "OPERATOR_EMAIL environment variable is required"
    );
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(email)) {
    throw new Error("Invalid operator email");
  }

  if (!password) {
    throw new Error(
      "OPERATOR_PASSWORD environment variable is required"
    );
  }

  if (password.length < 16 || password.length > 128) {
    throw new Error(
      "Operator password must contain 16 to 128 characters"
    );
  }

  return {
    name,
    email,
    password,
  };
};