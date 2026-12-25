
import type {
  PaymentCurrency,
} from "../constants/payment.js";

// =====================================
// SSLCOMMERZ Customer Information
// =====================================

export interface ISSLCommerzCustomer {
  name: string;

  email: string;

  phone: string;

  address: string;

  city: string;

  postcode?: string;
}

// =====================================
// SSLCOMMERZ Session Creation Input
// =====================================

export interface ISSLCommerzSessionInput {
  transactionId: string;

  requestNumber: string;

  amountInMinorUnits: number;

  currency: PaymentCurrency;

  customer: ISSLCommerzCustomer;
}

// =====================================
// SSLCOMMERZ Raw Session Response
// =====================================

export interface ISSLCommerzSessionResponse {
  status: string;

  failedreason?: string;

  sessionkey?: string;

  GatewayPageURL?: string;
}

// =====================================
// SSLCOMMERZ Normalized Session Result
// =====================================

export interface ISSLCommerzSessionResult {
  transactionId: string;

  sessionKey: string;

  gatewayPageUrl: string;

  gatewayStatus: string;
}

// =====================================
// SSLCOMMERZ Payment Validation Input
// =====================================

export interface ISSLCommerzValidationInput {
  validationId: string;
}

// =====================================
// SSLCOMMERZ Raw Transaction Information
// =====================================

export interface ISSLCommerzTransactionData {
  status: string;

  tran_id?: string;

  val_id?: string;

  amount?: string | number;

  currency?: string;

  currency_type?: string;

  currency_amount?: string | number;

  store_amount?: string | number;

  bank_tran_id?: string;

  card_type?: string;

  tran_date?: string;

  risk_level?: string | number;

  risk_title?: string;
}

// =====================================
// SSLCOMMERZ Raw Validation Response
// =====================================

export interface ISSLCommerzValidationResponse
  extends ISSLCommerzTransactionData {
  APIConnect?: string;

  error?: string;

  validated_on?: string;

  validated_by?: string;
}

// =====================================
// SSLCOMMERZ Normalized Validation Result
// =====================================

export interface ISSLCommerzValidationResult {
  gatewayStatus: string;

  transactionId: string | null;

  validationId: string | null;

  amountInMinorUnits: number | null;

  currency: string | null;

  bankTransactionId: string | null;

  paymentMethod: string | null;

  transactionDate: string | null;

  riskLevel: string | null;

  riskTitle: string | null;
}

// =====================================
// SSLCOMMERZ Transaction Query Input
// =====================================

export type SSLCommerzTransactionQueryInput =
  | {
      transactionId: string;

      sessionKey?: never;
    }
  | {
      sessionKey: string;

      transactionId?: never;
    };

// =====================================
// SSLCOMMERZ Raw Transaction Query Response
// =====================================

export interface ISSLCommerzTransactionQueryResponse {
  APIConnect?: string;

  no_of_trans_found?: number | string;

  element?: ISSLCommerzTransactionData[];

  error?: string;
}

// =====================================
// SSLCOMMERZ Normalized Transaction Query
// =====================================

export interface ISSLCommerzTransactionQueryResult {
  apiConnect: string | null;

  transactionCount: number;

  transactions: ISSLCommerzValidationResult[];
}

// =====================================
// SSLCOMMERZ Callback Payload
// =====================================

export interface ISSLCommerzCallbackPayload {
  status?: string;

  tran_id?: string;

  val_id?: string;

  amount?: string;

  currency?: string;

  currency_type?: string;

  currency_amount?: string;

  store_amount?: string;

  bank_tran_id?: string;

  card_type?: string;

  tran_date?: string;

  risk_level?: string;

  risk_title?: string;

  verify_sign?: string;

  verify_key?: string;

  verify_sign_sha2?: string;
}
