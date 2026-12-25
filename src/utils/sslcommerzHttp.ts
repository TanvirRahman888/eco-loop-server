
import sslcommerzConfig from "../config/sslcommerz.js";

import SSLCommerzError, {
  SSL_COMMERZ_ERROR_CLASSIFICATION,
} from "./SSLCommerzError.js";

// =====================================
// Gateway HTTP Request Options
// =====================================

interface SSLCommerzHttpOptions {
  method: "GET" | "POST";

  params?: URLSearchParams;
}

// =====================================
// Validate Gateway Endpoint
// =====================================

const validateEndpoint = (
  endpoint: string
): URL => {
  let url: URL;

  try {
    url = new URL(endpoint);
  } catch {
    throw new SSLCommerzError(
      500,
      "Invalid payment gateway endpoint configuration",
      SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
    );
  }

  const allowedOrigin = new URL(
    sslcommerzConfig.baseUrl
  ).origin;

  const allowedEndpoints = Object.values(
    sslcommerzConfig.endpoints
  );

  if (
    url.protocol !== "https:" ||
    url.origin !== allowedOrigin ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !allowedEndpoints.includes(endpoint)
  ) {
    throw new SSLCommerzError(
      500,
      "Unsupported payment gateway endpoint",
      SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
    );
  }

  return url;
};

// =====================================
// Prepare Gateway HTTP Request
// =====================================

const prepareRequest = (
  endpoint: string,
  options: SSLCommerzHttpOptions
) => {
  try {
    const url = validateEndpoint(endpoint);

    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    const requestOptions: RequestInit = {
      method: options.method,

      headers,

      redirect: "error",

      cache: "no-store",
    };

    // =====================================
    // Prepare GET Request
    // =====================================

    if (
      options.method === "GET" &&
      options.params
    ) {
      url.search = options.params.toString();
    }

    // =====================================
    // Prepare POST Request
    // =====================================

    if (options.method === "POST") {
      headers["Content-Type"] =
        "application/x-www-form-urlencoded";

      requestOptions.body =
        options.params?.toString() ?? "";
    }

    // =====================================
    // Configure Request Timeout
    // =====================================

    const timeoutSignal =
      AbortSignal.timeout(
        sslcommerzConfig.requestTimeoutMs
      );

    requestOptions.signal = timeoutSignal;

    return {
      url,

      requestOptions,

      timeoutSignal,
    };
  } catch (error: unknown) {
    // Preserve classified preparation errors

    if (error instanceof SSLCommerzError) {
      throw error;
    }

    // No network request has been dispatched

    throw new SSLCommerzError(
      500,
      "Unable to prepare payment gateway request",
      SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
    );
  }
};

// =====================================
// Execute Secure Gateway HTTP Request
// =====================================

const request = async (
  endpoint: string,

  options: SSLCommerzHttpOptions
): Promise<unknown> => {
  // =====================================
  // Phase 1: Prepare Request
  // =====================================

  const {
    url,
    requestOptions,
    timeoutSignal,
  } = prepareRequest(
    endpoint,
    options
  );

  // =====================================
  // Phase 2: Dispatch Gateway Request
  // =====================================

  try {
    const response = await fetch(
      url,

      requestOptions
    );

    // =====================================
    // Validate HTTP Response Status
    // =====================================

    if (!response.ok) {
      throw new SSLCommerzError(
        502,
        "Payment gateway returned an unsuccessful HTTP response",
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
      );
    }

    // =====================================
    // Parse Gateway JSON Response
    // =====================================

    let data: unknown;

    try {
      data = await response.json();
    } catch {
      if (timeoutSignal.aborted) {
        throw new SSLCommerzError(
          504,
          "Payment gateway request timed out",
          SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
        );
      }

      throw new SSLCommerzError(
        502,
        "Payment gateway returned an invalid JSON response",
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
      );
    }

    return data;
  } catch (error: unknown) {
    // =====================================
    // Handle Gateway Timeout
    // =====================================

    if (timeoutSignal.aborted) {
      throw new SSLCommerzError(
        504,
        "Payment gateway request timed out",
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
      );
    }

    // =====================================
    // Preserve Known Uncertain Errors
    // =====================================

    if (
      error instanceof SSLCommerzError &&
      error.classification ===
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
    ) {
      throw error;
    }

    // =====================================
    // Handle Network Communication Errors
    // =====================================

    // Once fetch has been invoked, never
    // classify an unexpected error as
    // safe for reservation release.

    throw new SSLCommerzError(
      502,
      "Unable to communicate with the payment gateway",
      SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
    );
  }
};

// =====================================
// Export Gateway HTTP Utility
// =====================================

export const SSLCommerzHttp = {
  request,
};
