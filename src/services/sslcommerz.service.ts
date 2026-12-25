
import sslcommerzConfig from "../config/sslcommerz.js";

import type {
  ISSLCommerzSessionInput,
  ISSLCommerzSessionResult,
  ISSLCommerzValidationInput,
  ISSLCommerzValidationResult,
  SSLCommerzTransactionQueryInput,
  ISSLCommerzTransactionQueryResult,
} from "../interfaces/sslcommerz.interface.js";

import {
  SSLCommerzValidation,
} from "../validations/sslcommerz.validation.js";

import {
  SSLCommerzHttp,
} from "../utils/sslcommerzHttp.js";

import {
  CollectionFee,
} from "../utils/collectionFee.js";

import {
  isSuccessfulGatewayStatus,
  normalizeSSLCommerzTransaction,
} from "../utils/normalizeSSLCommerzTransaction.js";

import AppError from "../utils/AppError.js";

import SSLCommerzError, {
  SSL_COMMERZ_ERROR_CLASSIFICATION,
} from "../utils/SSLCommerzError.js";

// =====================================
// Gateway Session Success Status
// =====================================

const SESSION_SUCCESS_STATUS = "SUCCESS";

// =====================================
// Validate Gateway Checkout URL
// =====================================

const validateGatewayPageUrl = (
  gatewayPageUrl: string
): string => {
  let url: URL;

  try {
    url = new URL(gatewayPageUrl);
  } catch {
    throw new SSLCommerzError(
      502,
      "Payment gateway returned an invalid checkout URL",
      SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
    );
  }

  const allowedOrigin = new URL(
    sslcommerzConfig.baseUrl
  ).origin;

  if (
    url.protocol !== "https:" ||
    url.origin !== allowedOrigin ||
    url.username ||
    url.password ||
    url.hash ||
    url.href.length > 2048
  ) {
    throw new SSLCommerzError(
      502,
      "Payment gateway returned an unsupported checkout URL",
      SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
    );
  }

  return url.href;
};

// =====================================
// Validate Callback URL Configuration
// =====================================

const validateCallbackUrls = (): void => {
  const callbackUrls = Object.values(
    sslcommerzConfig.callbackUrls
  );

  const hasInvalidCallbackUrl =
    callbackUrls.some(
      (callbackUrl) =>
        callbackUrl.length > 255
    );

  if (hasInvalidCallbackUrl) {
    throw new SSLCommerzError(
      500,
      "Payment gateway callback URL exceeds the supported length",
      SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
    );
  }
};

// =====================================
// Prepare Gateway Session Parameters
// =====================================

const prepareSessionParams = (
  input: ISSLCommerzSessionInput
): URLSearchParams => {
  const amount =
    CollectionFee.fromMinorUnits(
      input.amountInMinorUnits
    ).toFixed(2);

  // Split customer address into
  // gateway-supported address fields

  const addressCharacters = Array.from(
    input.customer.address
  );

  const addressLine1 =
    addressCharacters
      .slice(0, 50)
      .join("");

  const addressLine2 =
    addressCharacters
      .slice(50, 100)
      .join("");

  const params = new URLSearchParams({
    // Merchant credentials

    store_id:
      sslcommerzConfig.storeId,

    store_passwd:
      sslcommerzConfig.storePassword,

    // Transaction information

    total_amount: amount,

    currency: input.currency,

    tran_id: input.transactionId,

    // Callback URLs

    success_url:
      sslcommerzConfig.callbackUrls.success,

    fail_url:
      sslcommerzConfig.callbackUrls.fail,

    cancel_url:
      sslcommerzConfig.callbackUrls.cancel,

    ipn_url:
      sslcommerzConfig.callbackUrls.ipn,

    // Customer information

    cus_name: input.customer.name,

    cus_email: input.customer.email,

    cus_phone: input.customer.phone,

    cus_add1: addressLine1,

    cus_city: input.customer.city,

    cus_country: "Bangladesh",

    // Service information

    shipping_method: "NO",

    num_of_item: "1",

    product_name:
      "Waste Collection Service",

    product_category:
      "Waste Management",

    product_profile: "general",

    // Disable EMI

    emi_option: "0",

    // Merchant reference

    value_a: input.requestNumber,
  });

  if (addressLine2) {
    params.set(
      "cus_add2",
      addressLine2
    );
  }

  if (input.customer.postcode) {
    params.set(
      "cus_postcode",
      input.customer.postcode
    );
  }

  return params;
};

// =====================================
// Prepare Validated Session Request
// =====================================

const prepareSessionRequest = (
  input: ISSLCommerzSessionInput
) => {
  try {
    // Validate gateway session input

    const parsedInput =
      SSLCommerzValidation
        .sessionInputSchema
        .safeParse(input);

    if (!parsedInput.success) {
      throw new SSLCommerzError(
        400,
        "Invalid payment gateway session information",
        SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
      );
    }

    // Validate callback configuration

    validateCallbackUrls();

    // Prepare gateway request parameters

    const params =
      prepareSessionParams(
        parsedInput.data
      );

    return {
      input: parsedInput.data,

      params,
    };
  } catch (error: unknown) {
    // Preserve classified local errors

    if (
      error instanceof SSLCommerzError &&
      error.classification ===
        SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
    ) {
      throw error;
    }

    // No gateway request has been sent

    throw new SSLCommerzError(
      500,
      "Unable to prepare payment gateway session",
      SSL_COMMERZ_ERROR_CLASSIFICATION.NOT_DISPATCHED
    );
  }
};

// =====================================
// Parse Gateway Session Response
// =====================================

const parseSessionResponse = (
  transactionId: string,
  rawResponse: unknown
): ISSLCommerzSessionResult => {
  try {
    // Validate gateway response structure

    const parsedResponse =
      SSLCommerzValidation
        .sessionResponseSchema
        .safeParse(rawResponse);

    if (!parsedResponse.success) {
      throw new SSLCommerzError(
        502,
        "Payment gateway returned an invalid session response",
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
      );
    }

    const response =
      parsedResponse.data;

    // Check session creation status

    if (
      response.status !==
      SESSION_SUCCESS_STATUS
    ) {
      // A non-success response alone
      // does not establish that no
      // payable session exists.

      throw new SSLCommerzError(
        502,
        "Payment gateway did not confirm session creation",
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
      );
    }

    // Validate gateway session key

    const sessionKey =
      response.sessionkey?.trim();

    if (
      !sessionKey ||
      sessionKey.length > 500
    ) {
      throw new SSLCommerzError(
        502,
        "Payment gateway returned an invalid session key",
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
      );
    }

    // Validate checkout URL

    const gatewayPageUrl =
      response.GatewayPageURL?.trim();

    if (!gatewayPageUrl) {
      throw new SSLCommerzError(
        502,
        "Payment gateway did not return a checkout URL",
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
      );
    }

    const validatedGatewayPageUrl =
      validateGatewayPageUrl(
        gatewayPageUrl
      );

    // Return normalized session information

    return {
      transactionId,

      sessionKey,

      gatewayPageUrl:
        validatedGatewayPageUrl,

      gatewayStatus:
        response.status,
    };
  } catch (error: unknown) {
    // Preserve known uncertain errors

    if (
      error instanceof SSLCommerzError &&
      error.classification ===
        SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
    ) {
      throw error;
    }

    // The gateway request has already
    // completed. Unexpected parsing
    // errors must remain uncertain.

    throw new SSLCommerzError(
      502,
      "Unable to process payment gateway session response",
      SSL_COMMERZ_ERROR_CLASSIFICATION.UNCERTAIN_OUTCOME
    );
  }
};

// =====================================
// Create SSLCOMMERZ Payment Session
// =====================================

const createSession = async (
  input: ISSLCommerzSessionInput
): Promise<ISSLCommerzSessionResult> => {
  // Phase 1:
  // Validate and prepare session request

  const preparedRequest =
    prepareSessionRequest(input);

  // Phase 2:
  // Execute gateway HTTP request

  const rawResponse =
    await SSLCommerzHttp.request(
      sslcommerzConfig.endpoints.initiate,

      {
        method: "POST",

        params:
          preparedRequest.params,
      }
    );

  // Phase 3:
  // Validate and normalize response

  return parseSessionResponse(
    preparedRequest.input.transactionId,

    rawResponse
  );
};

// =====================================
// Prepare Payment Validation Parameters
// =====================================

const prepareValidationParams = (
  validationId: string
): URLSearchParams => {
  return new URLSearchParams({
    val_id: validationId,

    store_id:
      sslcommerzConfig.storeId,

    store_passwd:
      sslcommerzConfig.storePassword,

    format: "json",
  });
};

// =====================================
// Validate SSLCOMMERZ Payment
// =====================================

const validatePayment = async (
  input: ISSLCommerzValidationInput
): Promise<ISSLCommerzValidationResult> => {
  const parsedInput =
    SSLCommerzValidation
      .validationInputSchema
      .safeParse(input);

  if (!parsedInput.success) {
    throw new AppError(
      400,
      "Invalid payment validation information"
    );
  }

  const validationId =
    parsedInput.data.validationId;

  const rawResponse =
    await SSLCommerzHttp.request(
      sslcommerzConfig.endpoints.validate,

      {
        method: "GET",

        params:
          prepareValidationParams(
            validationId
          ),
      }
    );

  const parsedResponse =
    SSLCommerzValidation
      .validationResponseSchema
      .safeParse(rawResponse);

  if (!parsedResponse.success) {
    throw new AppError(
      502,
      "Payment gateway returned an invalid validation response"
    );
  }

  const response =
    parsedResponse.data;

  if (
    response.APIConnect &&
    response.APIConnect !== "DONE"
  ) {
    throw new AppError(
      502,
      "Payment gateway could not validate the transaction"
    );
  }

  if (response.error) {
    throw new AppError(
      502,
      "Payment gateway reported a validation error"
    );
  }

  const result =
    normalizeSSLCommerzTransaction(
      response
    );

  if (
    result.validationId !== null &&
    result.validationId !== validationId
  ) {
    throw new AppError(
      502,
      "Payment gateway returned a mismatched validation reference"
    );
  }

  if (
    isSuccessfulGatewayStatus(
      result.gatewayStatus
    ) &&
    result.validationId !== validationId
  ) {
    throw new AppError(
      502,
      "Payment gateway did not confirm the validation reference"
    );
  }

  return result;
};

// =====================================
// Prepare Transaction Query Parameters
// =====================================

const prepareTransactionQueryParams = (
  input: SSLCommerzTransactionQueryInput
): URLSearchParams => {
  const params = new URLSearchParams({
    store_id:
      sslcommerzConfig.storeId,

    store_passwd:
      sslcommerzConfig.storePassword,

    format: "json",
  });

  if (
    typeof input.transactionId === "string"
  ) {
    params.set(
      "tran_id",
      input.transactionId
    );
  } else {
    params.set(
      "sessionkey",
      input.sessionKey
    );
  }

  return params;
};

// =====================================
// Query SSLCOMMERZ Transaction
// =====================================

const queryTransaction = async (
  input: SSLCommerzTransactionQueryInput
): Promise<ISSLCommerzTransactionQueryResult> => {
  const parsedInput =
    SSLCommerzValidation
      .transactionQueryInputSchema
      .safeParse(input);

  if (!parsedInput.success) {
    throw new AppError(
      400,
      "Invalid payment transaction query information"
    );
  }

  const queryInput =
    parsedInput.data;

  const params =
    prepareTransactionQueryParams(
      queryInput
    );

  const rawResponse =
    await SSLCommerzHttp.request(
      sslcommerzConfig.endpoints.transactionQuery,

      {
        method: "GET",

        params,
      }
    );

  const parsedResponse =
    SSLCommerzValidation
      .transactionQueryResponseSchema
      .safeParse(rawResponse);

  if (!parsedResponse.success) {
    throw new AppError(
      502,
      "Payment gateway returned an invalid transaction query response"
    );
  }

  const response =
    parsedResponse.data;

  if (response.APIConnect !== "DONE") {
    throw new AppError(
      502,
      "Payment gateway could not complete the transaction query"
    );
  }

  if (response.error) {
    throw new AppError(
      502,
      "Payment gateway reported a transaction query error"
    );
  }

  const transactionCount =
    response.no_of_trans_found;

  if (
    transactionCount === null ||
    transactionCount === undefined
  ) {
    throw new AppError(
      502,
      "Payment gateway did not return a transaction count"
    );
  }

  const transactionData =
    response.element ?? [];

  if (
    transactionCount !==
    transactionData.length
  ) {
    throw new AppError(
      502,
      "Payment gateway returned an inconsistent transaction count"
    );
  }

  const transactions =
    transactionData.map(
      normalizeSSLCommerzTransaction
    );

  if (
    "transactionId" in queryInput &&
    transactions.some(
      (transaction) =>
        transaction.transactionId !==
        queryInput.transactionId
    )
  ) {
    throw new AppError(
      502,
      "Payment gateway returned a mismatched transaction reference"
    );
  }

  return {
    apiConnect:
      response.APIConnect,

    transactionCount,

    transactions,
  };
};

// =====================================
// Export SSLCOMMERZ Gateway Service
// =====================================

export const SSLCommerzService = {
  createSession,

  validatePayment,

  queryTransaction,
};
