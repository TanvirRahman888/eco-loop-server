import type {
  IAuthenticatedUser,
} from "../interfaces/auth.interface.js";

declare global {
  namespace Express {
    interface Request {
      user?: IAuthenticatedUser;
    }
  }
}

export {};