import {
  createAccessControl,
} from "better-auth/plugins/access";

import {
  USER_ROLES,
} from "../constants/roles.js";

// =====================================
// Restricted Administrator Permissions
// =====================================

const statements = {
  user: [
    "create",
    "list",
    "set-role",
    "ban",
    "impersonate",
    "impersonate-admins",
    "delete",
    "set-password",
    "set-email",
    "set-phone",
    "get",
    "update",
  ],

  session: [
    "list",
    "revoke",
    "delete",
  ],
} as const;

const accessControl =
  createAccessControl(statements);

// =====================================
// Deny Direct Plugin Permissions
// =====================================

const restrictedRole =
  accessControl.newRole({
    user: [],
    session: [],
  });

// =====================================
// EcoLoop Role Configuration
// =====================================

const roles = {
  [USER_ROLES.ADMIN]: restrictedRole,

  [USER_ROLES.OPERATOR]: restrictedRole,

  [USER_ROLES.CUSTOMER]: restrictedRole,
};

// =====================================
// Export Access Configuration
// =====================================

export const AuthAdminAccess = {
  accessControl,
  roles,
};