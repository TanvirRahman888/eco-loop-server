# EcoLoop — SSLCOMMERZ Payment Integration

## 1. Overview

EcoLoop integrates SSLCOMMERZ to process customer
payments for completed waste collection operations.

The payment module supports:

- Payment initiation.
- Payment attempt tracking.
- Hosted gateway redirection.
- Payment transaction verification.
- Successful payment callbacks.
- Failed payment callbacks.
- Cancelled payment callbacks.
- Instant Payment Notifications.
- Customer payment history.
- Administrator payment queries.
- Transaction consistency safeguards.
- Duplicate payment prevention.

The backend determines authoritative payment
amounts and verifies payment outcomes.

The frontend must never independently mark a
collection request as paid.

## 2. Environment Configuration

The payment integration requires:

```dotenv
SSLCOMMERZ_STORE_ID=your_sandbox_store_id
SSLCOMMERZ_STORE_PASSWORD=your_sandbox_store_password
SSLCOMMERZ_IS_LIVE=false
SSLCOMMERZ_CALLBACK_BASE_URL=http://localhost:5000
```

Store credentials must remain server-side.

Never expose the store password through
frontend environment variables, application
logs, browser requests, or public documentation.

## 3. Gateway Environments

| Environment | Base URL |
|---|---|
| Sandbox | https://sandbox.sslcommerz.com |
| Live | https://securepay.sslcommerz.com |

Sandbox mode:

```dotenv
SSLCOMMERZ_IS_LIVE=false
```

Live mode:

```dotenv
SSLCOMMERZ_IS_LIVE=true
```

Sandbox credentials must be used with the
sandbox environment.

Live credentials must be used with the
live environment.

Live payment processing requires an HTTPS
callback base URL.

Production configuration also requires HTTPS
for the callback base URL when sandbox mode
is enabled.

Keep sandbox mode enabled during initial
deployment and integration verification.

## 4. Gateway API Configuration

The backend uses the selected gateway base
URL with the following paths.

| Operation | Gateway path |
|---|---|
| Payment initiation | /gwprocess/v4/api.php |
| Transaction validation | /validator/api/validationserverAPI.php |
| Transaction query | /validator/api/merchantTransIDvalidationAPI.php |

These requests are performed by the backend.

The frontend does not communicate directly
with gateway verification APIs.

## 5. Application Payment Limits

| Setting | Configured value |
|---|---|
| Currency | BDT |
| Minimum amount | 10 BDT |
| Maximum amount | 500000 BDT |
| Maximum transaction ID length | 30 characters |
| Gateway request timeout | 30000 milliseconds |

These limits reflect the current application
configuration.

Merchant-specific gateway restrictions and
current SSLCOMMERZ requirements must be
verified before live deployment.

## 6. Payment Lifecycle

```mermaid
flowchart TD
    A[Waste Collection Recorded] --> B[Final Fee Confirmed]
    B --> C[AWAITING_PAYMENT]
    C --> D[Payment Initiated]
    D --> E[PENDING Payment Attempt]
    E --> F[SSLCOMMERZ Gateway]
    F --> G[Callback or IPN]
    G --> H[Backend Verification]
    H --> I{Confirmed Outcome}
    I -->|Verified success| J[PAID]
    I -->|Confirmed failure| K[FAILED Attempt]
    I -->|Uncertain outcome| L[PENDING Attempt]
    J --> M[Recycling Processing]
    M --> N[Request Completion]
```

Payment processing is separate from recycling
and collection completion.

A successfully paid collection request must
still satisfy recycling and completion rules.

## 7. Payment Eligibility

The payment initiation service determines
whether a collection request is eligible.

Relevant requirements include:

- Authenticated active customer.
- Customer ownership of the request.
- Eligible collection request status.
- Confirmed final collection fee.
- Valid supported currency.
- Valid payment amount.
- Existing payment attempt consistency.

The frontend must not bypass these checks.

The presence of a payment button does not
guarantee that payment initiation will succeed.

## 8. Initiate Payment

Endpoint:

POST /api/payments/initiate

Access: customer.

Authorization:

```http
Authorization: Bearer JWT_ACCESS_TOKEN
Content-Type: application/json
```

Request:

```json
{
  "requestId": "507f1f77bcf86cd799439015"
}
```

Only requestId is accepted.

Do not submit:

- Customer ID.
- Payment amount.
- Currency.
- Merchant transaction ID.
- Gateway session key.
- Payment status.
- Verification status.

The backend determines these values.

Successful initiation returns HTTP 201.

## 9. Payment Initiation Response

Example:

```json
{
  "success": true,
  "message": "Payment initiated successfully",
  "data": {
    "paymentId": "507f1f77bcf86cd799439016",
    "requestId": "507f1f77bcf86cd799439015",
    "requestNumber": "EXAMPLE-REQUEST",
    "transactionId": "example-transaction",
    "amount": 125,
    "currency": "BDT",
    "gateway": "sslcommerz",
    "status": "PENDING",
    "gatewayPageUrl": "https://example.com/gateway"
  }
}
```

The identifiers and gateway URL are illustrative.

Navigate the customer to the gatewayPageUrl
returned by the backend.

Do not construct a gateway session URL
manually.

## 10. Payment Amount Handling

The payment model stores:

- amount
- amountInMinorUnits
- currency

BDT minor units represent paisa.

For example:

| Amount in BDT | Minor units |
|---|---|
| 10.00 | 1000 |
| 125.50 | 12550 |
| 1000.00 | 100000 |

The backend uses minor-unit calculations
to reduce floating-point inconsistencies.

Payment amounts must be derived from
authoritative collection pricing.

Client-calculated fees must not be used
as payment authorization.

## 11. Payment Status Values

Collection request payment statuses:

- UNPAID
- PENDING
- PAID
- FAILED

Payment attempt statuses:

- PENDING
- PAID
- FAILED

UNPAID is not a payment attempt status.

Cancellation information is represented
through the payment outcome fields and
failure handling.

The payment attempt enumeration does not
contain a separate CANCELLED value.

## 12. Merchant Transaction Identifiers

Each payment attempt has a merchant
transaction identifier.

The application also maintains its own
payment record identifier.

These identifiers serve different purposes.

| Identifier | Purpose |
|---|---|
| paymentId | Application payment record |
| requestId | Collection request reference |
| requestNumber | Human-readable request reference |
| transactionId | Merchant gateway transaction reference |

The frontend should use paymentId when
retrieving a payment record.

Use requestId when filtering payment
history for a collection request.

## 13. Gateway Callback Configuration

The backend constructs callback URLs
from SSLCOMMERZ_CALLBACK_BASE_URL.

| Callback | Path |
|---|---|
| Success | /api/payments/success |
| Failure | /api/payments/fail |
| Cancellation | /api/payments/cancel |
| IPN | /api/payments/ipn |

All four callback endpoints use POST.

Example production callback base:

```dotenv
SSLCOMMERZ_CALLBACK_BASE_URL=https://YOUR-BACKEND-DOMAIN
```

Do not append /api or /api/payments
to the callback base environment variable.

The backend appends the required paths.

The callback endpoints must be reachable
by the gateway when performing real
sandbox or live transactions.

A localhost address is not directly
reachable by the remote gateway.

## 14. Callback Request Protection

Gateway callback routes are registered
before global application body parsers.

They use dedicated request protection:

- Supported content type validation.
- Restricted form parsing.
- Restricted JSON parsing.
- Callback body validation.
- Dedicated rate limiting.
- Cache prevention.
- Referrer protection.

Gateway callback payloads are not ordinary
customer API requests.

Customer JWT authentication is not required
for gateway callback endpoints.

Payment verification remains mandatory.

## 15. Callback Payload Contracts

All callback schemas require:

- tran_id

The success callback additionally requires:

- val_id

Other recognized gateway fields include:

- status
- amount
- currency
- currency_type
- currency_amount
- store_amount
- bank_tran_id
- card_type
- tran_date
- risk_level
- risk_title
- verify_sign
- verify_key
- verify_sign_sha2

Callback fields are not authoritative proof
of a successful transaction.

Do not expose a frontend operation that
constructs a success callback to confirm
a payment.

Gateway verification must be performed
by the backend.

## 16. Transaction Verification

The verification workflow checks payment
information against backend records and
gateway responses.

Relevant verification information includes:

- Merchant transaction identifier.
- Gateway validation identifier.
- Transaction amount in minor units.
- Currency.
- Gateway transaction status.
- Bank transaction reference.
- Payment method.
- Risk level.
- Risk title.

A successful payment outcome requires
consistent transaction verification.

Receiving a success callback alone is
not sufficient to establish payment.

## 17. Verification Failure Reasons

The backend defines the following
payment failure reasons:

- GATEWAY_INITIATION_FAILED
- PAYMENT_FAILED
- PAYMENT_CANCELLED
- VERIFICATION_FAILED
- AMOUNT_MISMATCH
- CURRENCY_MISMATCH
- TRANSACTION_MISMATCH
- RISK_DETECTED

These values support internal payment
classification and administrative review.

The frontend should display appropriate
user-facing messages without exposing
sensitive gateway implementation details.

## 18. Duplicate Payment Prevention

The payment implementation uses database
constraints and service-level consistency
checks to reduce duplicate payment attempts.

Relevant safeguards include:

- Unique merchant transaction identifiers.
- Unique applicable gateway references.
- Partial unique payment attempt constraints.
- Transactional payment updates.
- Collection request eligibility checks.
- Callback consistency checks.

Required database indexes must actually
exist before these safeguards can be
relied upon in production.

Model declarations alone are not proof
that production database indexes exist.

## 19. Payment Callback Consistency

The internal callback result includes:

- paymentId
- requestId
- transactionId
- status
- isVerified
- alreadyProcessed

The alreadyProcessed field supports
recognition of previously processed
payment outcomes.

Duplicate callbacks must not create
duplicate successful payment effects.

Concurrent callback handling and
transaction rollback behavior require
runtime verification.

## 20. Browser Callback Responses

The success, failure, and cancellation
controllers redirect the browser using
HTTP 303.

Frontend destination:

/payment/result

Supported query parameters:

- status=success
- status=failed
- status=pending
- status=error

Example:

/payment/result?status=success

The controller derives the status from
the processed backend result.

An exception during callback processing
may produce the error result.

Middleware failures may return an error
response before a redirect is generated.

## 21. Instant Payment Notification

Endpoint:

POST /api/payments/ipn

The IPN endpoint returns JSON instead
of redirecting the browser.

| HTTP status | Controller meaning |
|---|---|
| 200 | Confirmed final notification processed |
| 400 | Invalid notification payload |
| 404 | Payment transaction not found |
| 503 | Payment outcome remains unconfirmed |

An uncertain or inconsistent outcome
must not be treated as a confirmed
successful transaction.

Gateway retry behavior and acknowledgement
requirements remain subject to sandbox
and merchant policy verification.

## 22. Customer Payment History

Endpoints:

GET /api/payments

GET /api/payments/:id

Customers can retrieve their own
payment records.

Supported list filters include:

- page
- limit
- status
- requestId
- sortOrder

The response includes payment identifiers,
amount, currency, status, verification
information, payment method, and timestamps.

See API.md for the complete contract.

## 23. Administrator Payment Queries

Endpoints:

GET /api/admin/payments

GET /api/admin/payments/:id

Administrator payment queries support
additional filters and verification
information.

Relevant fields include:

- customerId
- amountInMinorUnits
- sslBankTransactionId
- gatewayStatus
- riskLevel
- riskTitle
- failureReason

Internal gateway session and validation
keys are excluded from the declared
payment query response interfaces.

Administrator access remains subject
to authentication and authorization.

## 24. Payment Rate Limiting

| Category | Limit | Window |
|---|---|---|
| Customer initiation | 10 | 15 minutes |
| Customer queries | 120 | 1 minute |
| Administrator queries | 180 | 1 minute |
| Browser callbacks | 120 | 1 minute |
| Gateway IPN | 300 | 1 minute |

Authenticated payment rate limits use
the current user identifier when
available.

Gateway callback limits use IP-based
identification.

These limits currently use instance-local
memory storage.

Vercel client IP identification and
deployment-wide quotas remain unverified.

## 25. Frontend Payment Result Integration

The frontend must implement:

/payment/result

The status query parameter is a
presentation hint only.

After returning from the gateway:

1. Restore authentication state.
2. Obtain a valid access token.
3. Identify the relevant payment safely.
4. Retrieve the authoritative payment.
5. Retrieve the associated collection
   request when needed.
6. Display the confirmed backend outcome.

The redirect does not include paymentId
or requestId.

The frontend may preserve non-sensitive
identifiers before gateway redirection.

Any preserved identifiers must be checked
through authenticated backend queries.

When the relevant payment cannot be
identified reliably, provide access to
payment and collection request history.

Do not guess which payment was completed.

## 26. Failure and Retry Handling

A failed browser redirect does not
independently prove that the backend
has finalized the payment as failed.

An uncertain initiation response must
not trigger unlimited automatic retries.

Before retrying payment initiation:

- Retrieve current collection request state.
- Retrieve relevant payment history.
- Determine whether an attempt is pending.
- Follow the backend eligibility rules.

Pending or ambiguous payments may require
reconciliation.

Do not create another payment attempt
merely because the frontend encountered
a network timeout.

## 27. Payment Notifications

The application includes payment-related
notification types:

- PAYMENT_REQUIRED
- PAYMENT_COMPLETED
- PAYMENT_FAILED

Notifications are personal application
records.

A notification is not a substitute
for retrieving the authoritative
payment record.

## 28. Payment Security

Never expose:

- Store password.
- Internal gateway validation keys.
- Private authentication tokens.
- Raw sensitive callback payloads.
- Unnecessary gateway response data.

Do not log payment credentials or
authentication tokens.

Use HTTPS for deployed payment
operations.

Ensure the payment callback routes
remain reachable without customer
authentication.

Keep payment verification and amount
validation on the backend.

## 29. Sandbox Verification Checklist

Before enabling live payment processing:

- [ ] Configure valid sandbox credentials.
- [ ] Confirm sandbox gateway connectivity.
- [ ] Configure a reachable HTTPS backend.
- [ ] Verify callback URL construction.
- [ ] Create an eligible collection request.
- [ ] Confirm the final collection fee.
- [ ] Initiate a sandbox payment.
- [ ] Complete a successful sandbox transaction.
- [ ] Verify the browser redirect.
- [ ] Verify the IPN response.
- [ ] Verify the payment record.
- [ ] Verify the collection request status.
- [ ] Verify payment notifications.
- [ ] Test failed payment handling.
- [ ] Test cancelled payment handling.
- [ ] Test repeated callbacks.
- [ ] Test concurrent callbacks.
- [ ] Test transaction amount mismatch.
- [ ] Test currency mismatch.
- [ ] Test transaction identifier mismatch.
- [ ] Test uncertain gateway outcomes.
- [ ] Verify duplicate payment prevention.
- [ ] Verify payment consistency after failures.
- [ ] Verify the frontend payment result page.

## 30. Outstanding Gateway Policies

The following matters require final
gateway-specific verification:

- Risk classification policies.
- Gateway transaction status semantics.
- Failure and cancellation reconciliation.
- Pending transaction recovery.
- IPN retry and acknowledgement behavior.
- Merchant transaction restrictions.
- Payment amount restrictions.
- Live merchant account requirements.
- Production gateway credential configuration.

Do not assume these policies are resolved
solely because application code compiles.

## 31. Implementation Status

Payment implementation and historical
regression checks have been completed
during backend development.

Additional payment tests are required
after subsequent backend changes.

Manual sandbox transactions, production
callback accessibility, gateway policy
verification, and frontend payment
integration remain outstanding.

Live payment processing must remain
disabled until the release requirements
have been satisfied.