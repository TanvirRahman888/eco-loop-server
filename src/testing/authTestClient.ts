import {
  getAuthTestConfig,
} from "../config/authTest.js";

import type {
  ITestRequestOptions,
  ITestResponse,
} from "../interfaces/authTest.interface.js";

// =====================================
// Authentication Test Client
// =====================================

export class AuthTestClient {
  private readonly config = getAuthTestConfig();

  private readonly cookies =
    new Map<string, string>();

  // =====================================
  // Store Response Cookies
  // =====================================

  private storeCookies(headers: Headers): void {
    const setCookies = headers.getSetCookie();

    for (const cookie of setCookies) {
      const firstPart = cookie.split(";")[0];

      if (!firstPart) {
        continue;
      }

      const separatorIndex = firstPart.indexOf("=");

      if (separatorIndex <= 0) {
        continue;
      }

      const name = firstPart
        .slice(0, separatorIndex)
        .trim();

      const value = firstPart.slice(
        separatorIndex + 1
      );

      const expired =
        /;\s*Max-Age=0(?:;|$)/i.test(cookie);

      if (!value || expired) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  // =====================================
  // Build Cookie Header
  // =====================================

  private getCookieHeader(): string {
    return Array.from(this.cookies.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");
  }

  // =====================================
  // Clear Stored Cookies
  // =====================================

  public clearCookies(): void {
    this.cookies.clear();
  }

  // =====================================
  // Execute HTTP Request
  // =====================================

  public async request<T = unknown>(
    path: string,

    options: ITestRequestOptions = {}
  ): Promise<ITestResponse<T>> {
    const {
      method = "GET",

      body,

      token,

      useCookies = true,

      headers: customHeaders = {},
    } = options;

    const headers = new Headers({
      Accept: "application/json",

      Origin: this.config.origin,

      ...customHeaders,
    });

    if (body !== undefined) {
      headers.set(
        "Content-Type",
        "application/json"
      );
    }

    if (token) {
      headers.set(
        "Authorization",
        `Bearer ${token}`
      );
    }

    if (useCookies) {
      const cookieHeader = this.getCookieHeader();

      if (cookieHeader) {
        headers.set("Cookie", cookieHeader);
      }
    }

    const response = await fetch(
      `${this.config.baseUrl}${path}`,
      {
        method,

        headers,

        ...(body !== undefined
          ? { body: JSON.stringify(body) }
          : {}),

        redirect: "manual",

        signal: AbortSignal.timeout(
          this.config.timeout
        ),
      }
    );

    if (useCookies) {
      this.storeCookies(response.headers);
    }

    const rawBody = await response.text();

    let data: unknown = null;

    if (rawBody) {
      try {
        data = JSON.parse(rawBody);
      } catch {
        data = rawBody;
      }
    }

    return {
      status: response.status,

      ok: response.ok,

      data: data as T,

      headers: response.headers,
    };
  }
}