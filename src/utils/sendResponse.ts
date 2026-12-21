import type { Response } from "express";

import type {
  IApiResponse,
} from "../interfaces/response.interface.js";

const sendResponse = <T>(
  res: Response,
  response: IApiResponse<T>
): Response => {
  const {
    statusCode = 200,
    success = true,
    message,
    data,
    meta,
  } = response;

  return res.status(statusCode).json({
    success,
    message,

    ...(meta !== undefined && { meta }),

    ...(data !== undefined && { data }),
  });
};

export default sendResponse;