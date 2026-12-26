# EcoLoop — REST API Reference

API Version: 1.0.0

This document describes the custom EcoLoop backend
API, including request payloads, validation rules,
authentication requirements, role permissions,
response structures, and lifecycle operations.

## 1. Base URLs

Local backend origin:

http://localhost:5000

Local API base URL:

http://localhost:5000/api

Production API base URL:

https://YOUR-BACKEND-DOMAIN/api

Replace the production placeholder with the actual
deployed backend origin.

Endpoint paths in this document include the /api
prefix unless otherwise specified.

## 2. Authentication and Authorization

Protected custom API endpoints require a valid
JWT access token.

```http
Authorization: Bearer YOUR_ACCESS_TOKEN
Content-Type: application/json
```

Better Auth authentication endpoints are mounted
under:

/api/auth

Authentication session cookies and JWT access
tokens serve different purposes.

The backend checks the current authentication
session, session generation, account status,
user role, and applicable resource ownership.

### Roles

| Role | API value |
|---|---|
| Administrator | admin |
| Operator | operator |
| Customer | customer |

### Account Status

- ACTIVE
- INACTIVE

Unless otherwise specified, authenticated endpoints
require an active account.

## 3. Response Conventions

### Standard Success Response

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

### Standard Paginated Response

```json
{
  "success": true,
  "message": "Records retrieved successfully",
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  },
  "data": []
}
```

### User Management Pagination

Administrator user lists and active operator lists
use a nested pagination structure.

```json
{
  "success": true,
  "message": "Users retrieved successfully",
  "data": {
    "users": [],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "totalPages": 3
    }
  }
}
```

### Standard Error Response

```json
{
  "success": false,
  "message": "Validation failed",
  "errorSources": [
    {
      "path": "name",
      "message": "Invalid or missing value"
    }
  ]
}
```

Specialized authentication, rate limit, readiness,
and payment callback responses may use different
response structures.

### Common HTTP Status Codes

| Status | Meaning |
|---|---|
| 200 | Successful operation |
| 201 | Resource or payment attempt created |
| 303 | Browser payment result redirect |
| 400 | Invalid request or validation failure |
| 401 | Missing, invalid, or expired authentication |
| 403 | Insufficient permissions |
| 404 | Resource or transaction not found |
| 409 | Conflict with current resource state |
| 413 | Request payload too large |
| 415 | Unsupported content type |
| 429 | Request rate limit exceeded |
| 500 | Internal server error |
| 503 | Service unavailable or payment outcome unconfirmed |

Exact error codes depend on the endpoint and its
service-level business rules.

## 4. API Data Conventions

- JSON request bodies use camelCase field names.
- Enum values are case-sensitive.
- MongoDB ObjectIds are represented as strings.
- Better Auth user IDs are strings and should not
  be assumed to be MongoDB ObjectIds.
- Response timestamps are serialized as date strings.
- Nullable fields may contain null.
- Monetary values are expressed in BDT where
  applicable.
- Waste weights are expressed in kilograms.
- Payment minor units represent paisa.
- Strict request schemas reject unknown fields.

Do not send complete database records as update
payloads. Submit only fields accepted by the
relevant validation schema.

Examples below use illustrative IDs, dates, and
values. Replace them with valid application data.

## 5. Root and Health Endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | / | Public |
| GET | /api/health | Public |

### Root Response

HTTP 200.

```json
{
  "success": true,
  "message": "Welcome to EcoLoop API",
  "version": "1.0.0"
}
```

### Health Check

Returns application readiness, application database
connectivity, authentication database connectivity,
process uptime, and timestamp.

Healthy status: HTTP 200.

Unavailable status: HTTP 503.

On Vercel, database initialization failures may
return a simplified HTTP 503 response before the
health controller executes.

Process uptime refers to the current execution
instance, not the entire Vercel deployment.

## 6. Current User Profile

### GET /api/users/me

Access: authenticated administrator, operator,
or customer.

Success: HTTP 200.

Example response:

```json
{
  "success": true,
  "message": "User profile retrieved successfully",
  "data": {
    "userId": "example-user-id",
    "email": "customer@example.com",
    "name": "Example Customer",
    "role": "customer",
    "accountStatus": "ACTIVE"
  }
}
```

Use this endpoint to retrieve the current
server-validated role and account status.

## 7. Waste Category Endpoints

### Endpoint Inventory

| Method | Endpoint | Access | Success |
|---|---|---|---|
| GET | /api/waste-categories | Public | 200 |
| GET | /api/waste-categories/:id | Public | 200 |
| GET | /api/admin/waste-categories | Admin | 200 |
| GET | /api/admin/waste-categories/:id | Admin | 200 |
| POST | /api/admin/waste-categories | Admin | 201 |
| PATCH | /api/admin/waste-categories/:id | Admin | 200 |
| DELETE | /api/admin/waste-categories/:id | Admin | 200 |

Public endpoints return active categories.

Administrator endpoints support management of
active and inactive categories.

### List Query Parameters

| Parameter | Accepted values | Default |
|---|---|---|
| search | String, maximum 100 characters | Omitted |
| page | Integer, 1–100000 | 1 |
| limit | Integer, 1–100 | 10 |
| sortBy | name, pricePerKg, createdAt, updatedAt | createdAt |
| sortOrder | asc, desc | desc |
| isActive | true, false; admin only | Omitted |

Example:

```http
GET /api/waste-categories?page=1&limit=12&sortBy=name&sortOrder=asc
```

List endpoints return top-level data and meta.

### Create Waste Category

POST /api/admin/waste-categories

```json
{
  "name": "Plastic",
  "description": "Recyclable plastic waste",
  "image": "https://example.com/plastic.jpg",
  "imagePublicId": null,
  "examples": [
    "Plastic bottles",
    "Plastic containers"
  ],
  "pricePerKg": 15,
  "isActive": true
}
```

### Validation

| Field | Requirement |
|---|---|
| name | Required, 2–100 characters |
| description | Required, 1–2000 characters |
| image | Required, valid HTTP or HTTPS URL |
| imagePublicId | Optional, nonempty string or null; default null |
| examples | Optional, maximum 30 strings; default [] |
| examples item | 1–200 characters |
| pricePerKg | Required, finite nonnegative number |
| isActive | Optional boolean; default true |

The backend maintains the category slug.

Do not submit slug, createdBy, or timestamps
in the create payload.

### Update Waste Category

PATCH /api/admin/waste-categories/:id

Submit at least one permitted field.

```json
{
  "pricePerKg": 20,
  "isActive": true
}
```

All creation field constraints apply to submitted
update fields.

### Delete Waste Category

DELETE /api/admin/waste-categories/:id

Deletion may deactivate the category when it is
referenced by existing application records.

Response data contains:

- action
- category

The action describes the deletion or deactivation
outcome.

### Waste Category Data Fields

Application model fields include:

- name
- slug
- description
- image
- imagePublicId
- examples
- pricePerKg
- isActive
- createdBy
- createdAt
- updatedAt

MongoDB records also have an identifier.

Exact returned fields depend on the service
projection and serialization.

## 8. Service Area Endpoints

### Endpoint Inventory

| Method | Endpoint | Access | Success |
|---|---|---|---|
| GET | /api/service-areas | Public | 200 |
| GET | /api/service-areas/:id | Public | 200 |
| GET | /api/admin/service-areas | Admin | 200 |
| GET | /api/admin/service-areas/:id | Admin | 200 |
| POST | /api/admin/service-areas | Admin | 201 |
| PATCH | /api/admin/service-areas/:id | Admin | 200 |
| DELETE | /api/admin/service-areas/:id | Admin | 200 |

Public endpoints return active service areas.

### List Query Parameters

| Parameter | Accepted values | Default |
|---|---|---|
| search | String, maximum 100 characters | Omitted |
| city | String, 2–100 characters | Omitted |
| page | Positive safe integer | 1 |
| limit | Integer, 1–100 | 10 |
| sortBy | name, city, createdAt, updatedAt | createdAt |
| sortOrder | asc, desc | desc |
| isActive | true, false; admin only | Omitted |

List responses contain top-level data and meta.

### Create Service Area

POST /api/admin/service-areas

```json
{
  "name": "Mirpur",
  "city": "Dhaka",
  "description": "Waste collection service area",
  "isActive": true
}
```

| Field | Requirement |
|---|---|
| name | Required, 2–100 characters |
| city | Required, 2–100 characters |
| description | Required, 1–1000 characters |
| isActive | Optional boolean; default true |

### Update Service Area

PATCH /api/admin/service-areas/:id

```json
{
  "description": "Updated service information",
  "isActive": true
}
```

At least one permitted field is required.

### Delete Service Area

DELETE /api/admin/service-areas/:id

Referenced service areas may be deactivated
instead of permanently deleted.

Response data contains:

- action
- serviceArea

### Service Area Data Fields

- name
- city
- description
- isActive
- createdBy
- createdAt
- updatedAt

## 9. Recycling Center Endpoints

### Endpoint Inventory

| Method | Endpoint | Access | Success |
|---|---|---|---|
| GET | /api/recycling-centers | Admin, Operator | 200 |
| GET | /api/recycling-centers/:id | Admin, Operator | 200 |
| GET | /api/admin/recycling-centers | Admin | 200 |
| GET | /api/admin/recycling-centers/:id | Admin | 200 |
| POST | /api/admin/recycling-centers | Admin | 201 |
| PATCH | /api/admin/recycling-centers/:id | Admin | 200 |
| DELETE | /api/admin/recycling-centers/:id | Admin | 200 |

The non-admin recycling center endpoints are
authenticated endpoints, not public endpoints.

They return active recycling centers.

### List Query Parameters

| Parameter | Accepted values | Default |
|---|---|---|
| search | String, maximum 100 characters | Omitted |
| city | String, 2–100 characters | Omitted |
| categoryId | MongoDB ObjectId | Omitted |
| page | Positive safe integer | 1 |
| limit | Integer, 1–100 | 10 |
| sortBy | name, city, createdAt, updatedAt | createdAt |
| sortOrder | asc, desc | desc |
| isActive | true, false; admin only | Omitted |

The calculated pagination offset must remain
within the safe integer range.

### Create Recycling Center

POST /api/admin/recycling-centers

```json
{
  "name": "Example Recycling Center",
  "address": "Mirpur, Dhaka",
  "city": "Dhaka",
  "phone": "",
  "email": "",
  "description": "Plastic recycling facility",
  "acceptedCategories": [
    "507f1f77bcf86cd799439011"
  ],
  "isActive": true
}
```

| Field | Requirement |
|---|---|
| name | Required, 2–150 characters |
| address | Required, 1–500 characters |
| city | Required, 2–100 characters |
| phone | Optional, valid phone format or empty; maximum 30 characters |
| email | Optional, valid email or empty; maximum 254 characters |
| description | Optional, maximum 1000 characters |
| acceptedCategories | Optional array of unique MongoDB ObjectIds |
| isActive | Optional boolean; default true |

Phone, email, and description default to empty
strings.

acceptedCategories defaults to an empty array.

### Update Recycling Center

PATCH /api/admin/recycling-centers/:id

```json
{
  "acceptedCategories": [
    "507f1f77bcf86cd799439011"
  ],
  "isActive": true
}
```

At least one permitted field is required.

### Delete Recycling Center

DELETE /api/admin/recycling-centers/:id

Referenced recycling centers may be deactivated
instead of permanently deleted.

Response data contains:

- action
- recyclingCenter

### Recycling Center Data Fields

- name
- address
- city
- phone
- email
- description
- acceptedCategories
- isActive
- createdBy
- createdAt
- updatedAt

The internal revision field supports database
consistency and must not be edited by clients.

## 10. Collection Request Endpoints

### Customer Endpoints

| Method | Endpoint | Success |
|---|---|---|
| POST | /api/collection-requests | 201 |
| GET | /api/collection-requests | 200 |
| GET | /api/collection-requests/:id | 200 |
| PATCH | /api/collection-requests/:id/cancel | 200 |

Access: customer.

Customers can access only their own requests.

### Administrator Endpoints

| Method | Endpoint | Success |
|---|---|---|
| GET | /api/admin/collection-requests | 200 |
| GET | /api/admin/collection-requests/:id | 200 |
| PATCH | /api/admin/collection-requests/:id/approve | 200 |
| PATCH | /api/admin/collection-requests/:id/reject | 200 |
| PATCH | /api/admin/collection-requests/:id/reassign | 200 |
| PATCH | /api/admin/collection-requests/:id/cancel | 200 |

Access: administrator.

### Operator Endpoints

| Method | Endpoint | Success |
|---|---|---|
| GET | /api/operator/collection-requests | 200 |
| GET | /api/operator/collection-requests/:id | 200 |
| PATCH | /api/operator/collection-requests/:id/schedule | 200 |
| PATCH | /api/operator/collection-requests/:id/collect | 200 |
| PATCH | /api/operator/collection-requests/:id/confirm-fee | 200 |
| PATCH | /api/operator/collection-requests/:id/process-recycling | 200 |
| PATCH | /api/operator/collection-requests/:id/complete | 200 |

Access: operator.

Operators can access their assigned requests.

### Common Collection Request Query Parameters

Applicable to customer, administrator, and
operator collection request list endpoints.

| Parameter | Accepted values | Default |
|---|---|---|
| search | String, 1–100 characters | Omitted |
| status | RequestStatus | Omitted |
| paymentStatus | PaymentStatus | Omitted |
| processingStatus | ProcessingStatus | Omitted |
| areaId | MongoDB ObjectId | Omitted |
| categoryId | MongoDB ObjectId | Omitted |
| page | Positive safe integer | 1 |
| limit | Integer, 1–100 | 10 |
| sortBy | createdAt, updatedAt, requestNumber, preferredDate, estimatedFee, finalFee | createdAt |
| sortOrder | asc, desc | desc |

Administrator lists additionally accept:

| Parameter | Requirement |
|---|---|
| customerId | User ID, 1–128 characters |
| operatorId | User ID, 1–128 characters |

The calculated pagination offset must remain
within the safe integer range.

List endpoints return top-level data and meta.

### 10.1 Create Collection Request

POST /api/collection-requests

```json
{
  "contactPhone": "01700000000",
  "items": [
    {
      "categoryId": "507f1f77bcf86cd799439011",
      "estimatedWeight": 5.5,
      "description": "Plastic bottles",
      "wasteImage": ""
    }
  ],
  "pickup": {
    "address": "Example pickup address",
    "areaId": "507f1f77bcf86cd799439012",
    "preferredDate": "2027-01-15",
    "preferredTimeSlot": "10:00-12:00",
    "instructions": "Contact before arrival"
  }
}
```

Use a currently eligible pickup date.

#### Contact Phone

Required Bangladesh mobile number.

Accepted prefixes:

- +880
- 880
- 0

The number must match a supported Bangladesh
mobile format beginning with 013–019 locally.

The backend normalizes it to +880 format.

#### Waste Items

| Field | Requirement |
|---|---|
| categoryId | Required MongoDB ObjectId |
| estimatedWeight | Required number, 0.01–10000 kg |
| description | Optional, maximum 1000 characters |
| wasteImage | Optional HTTPS URL or empty string |

The items array requires 1–50 entries.

Duplicate category IDs are prohibited.

Weights support at most two decimal places.

Description and wasteImage default to empty strings.

Image URLs must not contain URL credentials and
cannot exceed 2048 characters.

#### Pickup Information

| Field | Requirement |
|---|---|
| address | Required, 1–500 characters |
| areaId | Required MongoDB ObjectId |
| preferredDate | Required, YYYY-MM-DD |
| preferredTimeSlot | Required pickup time slot |
| instructions | Optional, maximum 1000 characters |

Instructions default to an empty string.

Booking rules:

- Asia/Dhaka timezone.
- No past dates.
- Maximum 90 calendar days in advance.
- Same-day pickup slots must not have started.

#### Supported Pickup Time Slots

- 08:00-10:00
- 10:00-12:00
- 12:00-14:00
- 14:00-16:00
- 16:00-18:00

The backend determines category pricing, resource
snapshots, customer identity, initial statuses,
and request identifiers.

Do not submit client-calculated authoritative fees.

### 10.2 Cancel Collection Request

Customer:

PATCH /api/collection-requests/:id/cancel

Administrator:

PATCH /api/admin/collection-requests/:id/cancel

```json
{
  "reason": "Pickup is no longer required"
}
```

Reason is required and must contain 1–1000
characters after trimming.

Cancellation is limited to eligible request
states and service-level business rules.

### 10.3 Approve and Assign Operator

PATCH /api/admin/collection-requests/:id/approve

```json
{
  "operatorId": "example-operator-user-id"
}
```

operatorId is required and must contain 1–128
characters.

The selected operator must satisfy backend
assignment eligibility requirements.

### 10.4 Reject Collection Request

PATCH /api/admin/collection-requests/:id/reject

```json
{
  "reason": "Collection is unavailable"
}
```

Reason is required, 1–1000 characters.

### 10.5 Reassign Operator

PATCH /api/admin/collection-requests/:id/reassign

```json
{
  "operatorId": "another-operator-user-id",
  "reason": "Operator availability changed"
}
```

operatorId: required, 1–128 characters.

reason: required, 1–1000 characters.

Reassignment is subject to request state and
operator eligibility restrictions.

### 10.6 Schedule Collection Request

PATCH /api/operator/collection-requests/:id/schedule

```json
{
  "confirmedDate": "2027-01-15",
  "confirmedTimeSlot": "10:00-12:00"
}
```

Both fields are required.

The confirmed date and time slot follow the
same calendar and eligibility rules as customer
pickup preferences.

### 10.7 Record Actual Waste Collection

PATCH /api/operator/collection-requests/:id/collect

```json
{
  "items": [
    {
      "categoryId": "507f1f77bcf86cd799439011",
      "actualWeight": 6.25
    }
  ],
  "proofImage": "",
  "notes": "Waste collected successfully"
}
```

| Field | Requirement |
|---|---|
| items | Required array, 1–50 entries |
| categoryId | Required MongoDB ObjectId |
| actualWeight | Required number, 0–10000 kg |
| proofImage | Optional HTTPS URL or empty string |
| notes | Optional, maximum 2000 characters |

Actual weights support at most two decimal places.

Duplicate category IDs are prohibited.

The backend calculates the final collection fee.

Submit the collection's actual category weights
rather than independent client-selected categories.

### 10.8 Confirm Final Collection Fee

PATCH /api/operator/collection-requests/:id/confirm-fee

Request body:

```json
{}
```

An omitted body is also accepted by the controller.

No additional fields are permitted.

This operation confirms the backend-calculated
fee and advances an eligible request to
AWAITING_PAYMENT.

### 10.9 Process Recycling

PATCH /api/operator/collection-requests/:id/process-recycling

```json
{
  "items": [
    {
      "itemId": "507f1f77bcf86cd799439013",
      "recyclableWeight": 5,
      "nonRecyclableWeight": 1.25,
      "recyclingCenterId": "507f1f77bcf86cd799439014",
      "notes": "Recyclable plastic separated"
    }
  ]
}
```

| Field | Requirement |
|---|---|
| items | Required array, 1–50 entries |
| itemId | Required waste item ObjectId |
| recyclableWeight | Required number, 0–10000 kg |
| nonRecyclableWeight | Required number, 0–10000 kg |
| recyclingCenterId | Conditional ObjectId or null |
| notes | Optional, maximum 1000 characters |

Important:

Use the stored waste item's _id as itemId.

Do not use categoryId in place of itemId.

Duplicate item IDs are prohibited.

A recycling center is required when recyclable
weight is greater than zero.

A recycling center must not be supplied when
recyclable weight is zero. Use null or omit it.

The backend also applies service-level rules
covering payment status, assignment, waste item
coverage, weight consistency, and recycling
center eligibility.

Processing changes processingStatus to PROCESSED
while the request remains PAID.

### 10.10 Complete Collection Request

PATCH /api/operator/collection-requests/:id/complete

```json
{
  "notes": "Collection and recycling completed"
}
```

Notes are optional, maximum 1000 characters.

An empty object is accepted.

Completion requires an eligible paid and
processed collection request.

Successful completion sets the request status
to COMPLETED.

## 11. Collection Request Data Structure

The application collection request interface
contains the following principal fields.

### Identity and Ownership

- requestNumber
- customerId
- customer
- operatorId
- operator

Customer and operator snapshots contain:

- name
- email
- phone

operatorId may be null.

### Waste Items

Each stored waste item contains:

- _id
- categoryId
- categoryName
- categoryImage
- pricePerKg
- estimatedWeight
- actualWeight
- description
- wasteImage
- estimatedFee
- finalFee
- recycling

actualWeight and finalFee may be null before
collection.

### Recycling Information

Each waste item's recycling object contains:

- recyclableWeight
- nonRecyclableWeight
- recyclingCenterId
- recyclingCenterName
- notes
- status
- processedAt

recyclingCenterId and processedAt may be null.

### Pickup Information

- address
- areaId
- areaName
- city
- preferredDate
- preferredTimeSlot
- instructions

### Schedule Information

- confirmedDate
- confirmedTimeSlot
- scheduledAt

These fields may be null before scheduling.

### Collection Details

- collectedAt
- proofImage
- notes

### Pricing

- currency
- totalEstimatedWeight
- totalActualWeight
- estimatedFee
- finalFee

totalActualWeight and finalFee may be null.

### Lifecycle Information

- status
- paymentStatus
- processingStatus
- approvedBy
- approvedAt
- assignedBy
- assignedAt
- rejectionReason
- rejectedBy
- rejectedAt
- cancellationReason
- cancelledBy
- cancelledAt
- completedAt
- statusHistory
- createdAt
- updatedAt

Status history records contain:

- status
- changedBy
- note
- changedAt

These are application model fields. Endpoint
response projections and populated fields must
be confirmed against service implementations
and actual API responses before treating the
entire model as a frontend DTO.

## 12. Collection Request Lifecycle

### Request Status Values

- REQUESTED
- APPROVED
- REJECTED
- SCHEDULED
- COLLECTED
- AWAITING_PAYMENT
- PAID
- COMPLETED
- CANCELLED

### Declared Status Transitions

| Current status | Allowed destination statuses |
|---|---|
| REQUESTED | APPROVED, REJECTED, CANCELLED |
| APPROVED | SCHEDULED, REJECTED, CANCELLED |
| SCHEDULED | COLLECTED, REJECTED, CANCELLED |
| COLLECTED | AWAITING_PAYMENT |
| AWAITING_PAYMENT | PAID |
| PAID | COMPLETED |
| COMPLETED | None |
| REJECTED | None |
| CANCELLED | None |

Individual service operations may enforce
additional restrictions beyond this table.

### Cancellable Statuses

- REQUESTED
- APPROVED
- SCHEDULED

### Payment Status

- UNPAID
- PENDING
- PAID
- FAILED

### Processing Status

- PENDING
- PROCESSED

Processing status is separate from request status.

A request remains PAID during recycling processing.

## 13. Payment Endpoints

### Customer Payment Endpoints

| Method | Endpoint | Success |
|---|---|---|
| POST | /api/payments/initiate | 201 |
| GET | /api/payments | 200 |
| GET | /api/payments/:id | 200 |

Access: customer.

### Administrator Payment Endpoints

| Method | Endpoint | Success |
|---|---|---|
| GET | /api/admin/payments | 200 |
| GET | /api/admin/payments/:id | 200 |

Access: administrator.

### Gateway Callback Endpoints

| Method | Endpoint | Normal response |
|---|---|---|
| POST | /api/payments/success | 303 redirect |
| POST | /api/payments/fail | 303 redirect |
| POST | /api/payments/cancel | 303 redirect |
| POST | /api/payments/ipn | JSON acknowledgement |

Gateway endpoints do not require customer JWTs.

They use dedicated callback validation, rate
limiting, gateway verification, and payment
consistency safeguards.

### Initiate Payment

POST /api/payments/initiate

```json
{
  "requestId": "507f1f77bcf86cd799439015"
}
```

requestId is required and must be a valid
MongoDB ObjectId.

Do not submit an amount, currency, customer ID,
gateway status, or transaction ID.

The backend determines these values.

Example successful response:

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

Redirect the customer to the gatewayPageUrl
returned by the backend.

The example URL is illustrative and is not a
real payment gateway session.

### Customer Payment Query Parameters

| Parameter | Accepted values | Default |
|---|---|---|
| page | Integer, 1–10000 | 1 |
| limit | Integer, 1–100 | 10 |
| status | PENDING, PAID, FAILED | Omitted |
| requestId | MongoDB ObjectId | Omitted |
| sortOrder | asc, desc | desc |

### Administrator Payment Query Parameters

| Parameter | Accepted values | Default |
|---|---|---|
| page | Integer, 1–10000 | 1 |
| limit | Integer, 1–100 | 10 |
| searchTerm | String, 1–100 characters | Omitted |
| status | PENDING, PAID, FAILED | Omitted |
| customerId | String, 1–255 characters | Omitted |
| requestId | MongoDB ObjectId | Omitted |
| isVerified | true, false | Omitted |
| startDate | YYYY-MM-DD | Omitted |
| endDate | YYYY-MM-DD | Omitted |
| sortBy | createdAt, updatedAt, paidAt, amount, requestNumber, status | createdAt |
| sortOrder | asc, desc | desc |

When both dates are supplied, endDate cannot
precede startDate.

Notice that payment searching uses searchTerm,
whereas several other list APIs use search.

### Customer Payment Response Fields

- paymentId
- requestId
- requestNumber
- amount
- currency
- gateway
- paymentMethod
- transactionId
- status
- isVerified
- verifiedAt
- paidAt
- failedAt
- cancelledAt
- createdAt
- updatedAt

The verification and outcome timestamps may
be null.

### Administrator Payment Response Fields

Administrator payment responses extend the
customer payment response with:

- customerId
- amountInMinorUnits
- sslBankTransactionId
- gatewayStatus
- riskLevel
- riskTitle
- failureReason

Internal gateway session and validation keys
are not part of these query response interfaces.

### Payment Attempt Status

- PENDING
- PAID
- FAILED

UNPAID is a collection request payment status,
not a payment attempt status.

### Browser Payment Result

Browser callbacks redirect to:

/payment/result?status=VALUE

Supported values:

- success
- failed
- pending
- error

The controller derives this status from the
server-side callback processing result.

The URL parameter is not authoritative proof
of payment.

Retrieve authenticated backend payment or
collection request data to display confirmed
payment information.

### Instant Payment Notification

POST /api/payments/ipn

Typical controller outcomes:

| HTTP status | Meaning |
|---|---|
| 200 | Final payment notification processed |
| 400 | Invalid notification payload |
| 404 | Payment transaction not found |
| 503 | Payment outcome pending, inconsistent, or unconfirmed |

Middleware may return other error statuses before
the controller is reached.

### Callback Payload Requirements

Gateway callbacks accept gateway-generated
form or JSON payloads, subject to the callback
guard.

All callbacks require tran_id.

Success callbacks additionally require val_id.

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

These endpoints are intended for the payment
gateway workflow, not ordinary frontend payment
confirmation requests.

## 14. Notification Endpoints

Access: authenticated administrator, operator,
or customer.

All operations are scoped to the current user.

| Method | Endpoint | Success |
|---|---|---|
| GET | /api/notifications | 200 |
| GET | /api/notifications/unread-count | 200 |
| PATCH | /api/notifications/read-all | 200 |
| PATCH | /api/notifications/:id/read | 200 |

### Notification Query Parameters

| Parameter | Accepted values | Default |
|---|---|---|
| page | Integer, 1–10000 | 1 |
| limit | Integer, 1–100 | 10 |
| type | NotificationType | Omitted |
| isRead | true, false | Omitted |
| sortOrder | asc, desc | desc |

### Notification Types

- NEW_REQUEST
- REQUEST_APPROVED
- REQUEST_REJECTED
- OPERATOR_ASSIGNED
- PICKUP_SCHEDULED
- WASTE_COLLECTED
- PAYMENT_REQUIRED
- PAYMENT_COMPLETED
- PAYMENT_FAILED
- RECYCLING_COMPLETED
- REQUEST_COMPLETED
- REQUEST_CANCELLED
- GENERAL

### Notification Response Fields

- _id
- type
- title
- message
- requestId
- link
- isRead
- readAt
- createdAt
- updatedAt

requestId and readAt may be null.

The link field may be an empty string.

### Unread Count

GET /api/notifications/unread-count

```json
{
  "success": true,
  "message": "Unread notification count retrieved successfully",
  "data": {
    "unreadCount": 3
  }
}
```

### Mark One Notification as Read

PATCH /api/notifications/:id/read

No request payload is required.

Returns the notification response.

### Mark All Notifications as Read

PATCH /api/notifications/read-all

No request payload is required.

```json
{
  "success": true,
  "message": "All notifications marked as read successfully",
  "data": {
    "modifiedCount": 3
  }
}
```

## 15. Dashboard Endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | /api/admin/dashboard | Admin |
| GET | /api/operator/dashboard | Operator |
| GET | /api/customer/dashboard | Customer |

Success: HTTP 200.

### Query Parameters

| Parameter | Accepted values | Default |
|---|---|---|
| recentLimit | Integer, 1–20 | 5 |

No date-range query parameters are currently
defined by the dashboard validation schema.

### Common Dashboard Response

All dashboard responses include:

- role
- generatedAt
- requests
- environmentalImpact
- recentRequests

### Request Statistics

The requests object contains:

- totalRequests
- activeRequests
- completedRequests
- rejectedRequests
- cancelledRequests
- awaitingPaymentRequests
- pendingRecyclingRequests
- pendingCompletionRequests
- statusBreakdown

statusBreakdown maps each request status to
its corresponding count.

### Environmental Impact

The environmentalImpact object contains:

- totalCollectedWeight
- totalRecyclableWeight
- totalNonRecyclableWeight
- totalProcessedWeight
- recyclingRate
- weightUnit

weightUnit is kg.

### Recent Request Fields

- _id
- requestNumber
- status
- paymentStatus
- processingStatus
- estimatedWeight
- actualWeight
- estimatedFee
- finalFee
- createdAt
- updatedAt
- completedAt

actualWeight, finalFee, and completedAt may
be null.

### Administrator Dashboard

Additional response objects:

users:

- totalUsers
- roleBreakdown
- accountStatusBreakdown
- unknownRoleUsers
- unknownAccountStatusUsers

financial:

- currency
- successfulPayments
- totalPaidAmount
- totalPaidAmountInMinorUnits

resources:

- wasteCategories
- serviceAreas
- recyclingCenters

Each resource statistics object contains:

- total
- active
- inactive

Financial totals represent the backend's
verified payment aggregation rather than
profit or merchant settlement totals.

### Operator Dashboard

Additional fields:

assignments:

- totalAssignedRequests
- pendingPickups
- scheduledPickups
- collectedRequests
- pendingPayments
- pendingRecycling
- pendingCompletion
- completedRequests

unreadNotifications:

- Number of unread personal notifications.

### Customer Dashboard

Additional fields:

financial:

- currency
- successfulPayments
- totalPaidAmount
- totalPaidAmountInMinorUnits

unreadNotifications:

- Number of unread personal notifications.

Customer and operator dashboards use their
respective user scopes.

## 16. Administrator User Management

Access: administrator.

| Method | Endpoint | Success |
|---|---|---|
| GET | /api/admin/users | 200 |
| GET | /api/admin/users/:id | 200 |
| PATCH | /api/admin/users/:id/status | 200 |

### User List Query Parameters

| Parameter | Accepted values | Default |
|---|---|---|
| page | Integer, 1–10000 | 1 |
| limit | Integer, 1–100 | 10 |
| search | String, 1–100 characters | Omitted |
| role | admin, operator, customer | Omitted |
| accountStatus | ACTIVE, INACTIVE | Omitted |
| sortOrder | asc, desc | desc |

List results contain data.users and
data.pagination.

### Managed User Response Fields

- userId
- name
- email
- phone
- image
- emailVerified
- role
- accountStatus
- createdAt
- updatedAt

image may be null.

User credentials and password hashes are not
part of the managed user response interface.

### User ID Validation

The user ID must contain 1–128 characters.

Permitted characters:

- Letters
- Digits
- Underscores
- Hyphens

### Update Account Status

PATCH /api/admin/users/:id/status

```json
{
  "accountStatus": "INACTIVE"
}
```

Allowed values:

- ACTIVE
- INACTIVE

Account status changes are subject to backend
eligibility restrictions.

Administrator accounts are protected against
ordinary account status modification.

Deactivation may be rejected when the account
has outstanding collection or payment operations.

The operation also applies session revocation
and session generation safeguards.

Do not assume that submitting INACTIVE will
always succeed.

## 17. Administrator Operator Management

Access: administrator.

| Method | Endpoint | Success |
|---|---|---|
| GET | /api/admin/operators | 200 |
| POST | /api/admin/operators | 201 |

### List Active Operators

GET /api/admin/operators

| Parameter | Accepted values | Default |
|---|---|---|
| page | Integer, 1–10000 | 1 |
| limit | Integer, 1–100 | 20 |
| search | String, 1–100 characters | Omitted |
| sortOrder | asc, desc | desc |

Returns active operators using the nested
data.users and data.pagination structure.

Use this endpoint when populating administrator
operator assignment dropdowns.

### Create Operator

POST /api/admin/operators

```json
{
  "name": "Example Operator",
  "email": "operator@example.com",
  "password": "REPLACE_WITH_SECURE_PASSWORD"
}
```

| Field | Requirement |
|---|---|
| name | Required, 2–100 characters |
| email | Required, valid email, maximum 254 characters |
| password | Required, 16–128 characters |

Email addresses are normalized to lowercase.

Do not submit role or accountStatus.

The backend controls the new operator's
role and initial account status.

## 18. Rate Limiting

The following request limits are configured.

| Category | Maximum | Window |
|---|---|---|
| General application API | 300 | 1 minute |
| Express authentication requests | 300 | 15 minutes |
| Health endpoint | 60 | 1 minute |
| Better Auth default | 100 | 60 seconds |
| Email sign-in | 5 | 60 seconds |
| Email registration | 5 | 60 seconds |
| Payment initiation | 10 | 15 minutes |
| Customer payment queries | 120 | 1 minute |
| Admin payment queries | 180 | 1 minute |
| Browser payment callbacks | 120 | 1 minute |
| Gateway IPN | 300 | 1 minute |

Multiple applicable limits may affect an endpoint.

HTTP 429 indicates a rate limit has been exceeded.

Frontend clients should avoid unnecessary
polling, duplicate mutations, and immediate
retry loops.

Current rate limiting uses instance-local
memory storage.

Deployment-wide quotas and Vercel client IP
identification require additional verification.

## 19. Development-Only Authorization Endpoints

These endpoints are registered only when
NODE_ENV is development.

| Method | Endpoint | Access |
|---|---|---|
| GET | /api/users/customer-test | Customer |
| GET | /api/users/operator-test | Operator |
| GET | /api/users/admin-test | Admin |
| GET | /api/users/management-test | Admin, Operator |

These endpoints are intended for development
authorization verification and are not production
application features.

## 20. Endpoint Inventory Summary

| Module | Production endpoints |
|---|---|
| Root and health | 2 |
| User profile | 1 |
| Waste categories | 7 |
| Service areas | 7 |
| Recycling centers | 7 |
| Collection requests and recycling | 17 |
| Payments and callbacks | 9 |
| Notifications | 4 |
| Dashboards | 3 |
| Administrator users | 3 |
| Administrator operators | 2 |
| Total | 62 |

Four additional authorization test endpoints
are available in development.

Total custom endpoints, including development
authorization endpoints: 66.

Better Auth's internally registered endpoints
are excluded from these counts.

## 21. Implementation Verification Notes

This document is based on the backend routes,
validation schemas, controllers, constants,
and TypeScript interfaces reviewed during
development.

Request validation constraints and controller
response structures have been documented from
the implementation.

Database model interfaces are not automatically
identical to public API response DTOs.

Exact service projections, populated fields,
individual business-rule error codes, and
runtime behavior must be verified against
service source and actual API responses.

Production deployment and comprehensive
frontend integration testing remain necessary.