
import config from "./env.js";

import {
  PAYMENT_CURRENCY,
} from "../constants/payment.js";

import type {
  PaymentCurrency,
} from "../constants/payment.js";

// =====================================
// SSLCOMMERZ Configuration Interface
// =====================================

interface SSLCommerzConfig {
  storeId: string;
  storePassword: string;

  isLive: boolean;

  currency: PaymentCurrency;

  baseUrl: string;

  endpoints: {
    initiate: string;
    validate: string;
    transactionQuery: string;
  };

  callbackBaseUrl: string;

  callbackUrls: {
    success: string;
    fail: string;
    cancel: string;
    ipn: string;
  };

  limits: {
    minAmount: number;
    maxAmount: number;
    maxTransactionIdLength: number;
  };

  requestTimeoutMs: number;
}

// =====================================
// SSLCOMMERZ Gateway Base URLs
// =====================================

const SSL_COMMERZ_BASE_URLS = {
  SANDBOX:
    "https://sandbox.sslcommerz.com",

  LIVE:
    "https://securepay.sslcommerz.com",
} as const;

// =====================================
// Select Gateway Environment
// =====================================

const baseUrl =
  config.sslcommerzIsLive
    ? SSL_COMMERZ_BASE_URLS.LIVE
    : SSL_COMMERZ_BASE_URLS.SANDBOX;

// =====================================
// Payment Callback Base URL
// =====================================

const callbackBaseUrl =
  config.sslcommerzCallbackBaseUrl;

// =====================================
// SSLCOMMERZ Configuration
// =====================================

const sslcommerzConfig: SSLCommerzConfig = {
  storeId: config.sslcommerzStoreId,

  storePassword:
    config.sslcommerzStorePassword,

  isLive: config.sslcommerzIsLive,

  currency: PAYMENT_CURRENCY.BDT,

  baseUrl,

  // =====================================
  // Gateway API Endpoints
  // =====================================

  endpoints: {
    initiate:
      `${baseUrl}/gwprocess/v4/api.php`,

    validate:
      `${baseUrl}/validator/api/validationserverAPI.php`,

    transactionQuery:
      `${baseUrl}/validator/api/merchantTransIDvalidationAPI.php`,
  },

  // =====================================
  // Backend Callback URLs
  // =====================================

  callbackBaseUrl,

  callbackUrls: {
    success:
      `${callbackBaseUrl}/api/payments/success`,

    fail:
      `${callbackBaseUrl}/api/payments/fail`,

    cancel:
      `${callbackBaseUrl}/api/payments/cancel`,

    ipn:
      `${callbackBaseUrl}/api/payments/ipn`,
  },

  // =====================================
  // Gateway Transaction Limits
  // =====================================

  limits: {
    minAmount: 10,

    maxAmount: 500000,

    maxTransactionIdLength: 30,
  },

  // =====================================
  // Gateway Request Timeout
  // =====================================

  requestTimeoutMs: 30000,
};

export default sslcommerzConfig;
