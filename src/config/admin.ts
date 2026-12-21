import "./env.js";

interface AdminConfig {
  name: string;
  email: string;
  password: string;
}

export const getAdminConfig = (): AdminConfig => {
  const name = process.env.ADMIN_NAME?.trim();

  const email = process.env.ADMIN_EMAIL
    ?.trim()
    .toLowerCase();

  const password = process.env.ADMIN_PASSWORD;

  if (!name) {
    throw new Error(
      "ADMIN_NAME environment variable is required"
    );
  }

  if (!email) {
    throw new Error(
      "ADMIN_EMAIL environment variable is required"
    );
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(email)) {
    throw new Error("Invalid administrator email");
  }

  if (!password) {
    throw new Error(
      "ADMIN_PASSWORD environment variable is required"
    );
  }

  if (password.length < 16 || password.length > 128) {
    throw new Error(
      "Administrator password must contain 16 to 128 characters"
    );
  }

  return {
    name,
    email,
    password,
  };
};