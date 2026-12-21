export type TestHttpMethod =
  | "GET"
  | "POST"
  | "PATCH"
  | "PUT"
  | "DELETE";

export interface ITestRequestOptions {
  method?: TestHttpMethod;

  body?: Record<string, unknown>;

  token?: string;

  useCookies?: boolean;

  headers?: Record<string, string>;
}

export interface ITestResponse<T = unknown> {
  status: number;

  ok: boolean;

  data: T;

  headers: Headers;
}

export interface ITestUser {
  id: string;

  name: string;

  email: string;

  role: string;

  accountStatus: string;
}

export interface ITestSignInResponse {
  token?: string;

  user: ITestUser;
}

export interface ITestSessionResponse {
  session: {
    id: string;
    userId: string;
  };

  user: ITestUser;
}

export interface ITestTokenResponse {
  token: string;
}

export interface ITestApiResponse<T = unknown> {
  success: boolean;

  message: string;

  data?: T;
}