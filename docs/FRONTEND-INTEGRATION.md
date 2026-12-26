# EcoLoop — Frontend Integration Guide

## 1. Purpose

This document describes the proposed frontend
integration architecture for the EcoLoop
backend API.

The complete endpoint reference is available
in API.md.

Authentication details are available in
AUTHENTICATION.md.

The frontend architecture described here is
a proposed implementation guide rather than
an already implemented frontend.

## 2. API Configuration

Local backend origin:

http://localhost:5000

Local API base URL:

http://localhost:5000/api

Local authentication base URL:

http://localhost:5000/api/auth

The frontend should configure the backend
origin through its framework-supported
public environment variable mechanism.

Use one centralized configuration source
rather than hardcoding backend URLs
throughout the application.

Only public configuration values belong
in frontend environment variables.

Never expose:

- MongoDB credentials.
- Better Auth secrets.
- Google OAuth client secrets.
- SSLCOMMERZ store passwords.
- Administrator initialization passwords.
- Operator initialization passwords.

## 3. Proposed Frontend Architecture

```text
Frontend Application
|
|-- Authentication Client
|-- Authentication State
|-- Access Token Manager
|-- Centralized API Client
|-- API Services
|-- Query and Mutation Management
|-- Protected Routes
|-- Role-Based Layouts
|-- Public Pages
|-- Customer Dashboard
|-- Operator Dashboard
|-- Administrator Dashboard
```

Keep authentication state, API requests,
business data, and presentation concerns
separate.

The final implementation structure depends
on the frontend framework and selected
libraries.

## 4. Better Auth Client Integration

Initialize Better Auth using the configured
backend authentication origin.

The installed server package supports the
JWT plugin and its client integration.

The frontend should support:

- Email registration.
- Email sign-in.
- Google OAuth sign-in.
- Session retrieval.
- JWT acquisition.
- Sign-out.

Use the installed frontend Better Auth
client's documented methods and types.

For direct browser authentication requests,
include credentials so the browser can
send and receive authentication cookies.

Do not implement password hashing or
authentication session creation manually
in the frontend.

## 5. Authentication Initialization

On application initialization:

1. Determine whether a Better Auth session
   exists.
2. Obtain a JWT when a session is available.
3. Request GET /api/users/me.
4. Store the current application user.
5. Resolve the authentication loading state.
6. Render routes according to current
   authentication and authorization state.

The application should distinguish:

- Authentication loading.
- Unauthenticated.
- Authenticated.
- Authentication recovery.
- Access denied.

Do not redirect authenticated users to
sign-in while initialization is still
in progress.

## 6. Access Token Acquisition

The frontend can obtain a JWT through:

GET /api/auth/token

Example browser request:

```ts
const response = await fetch(
  `${backendOrigin}/api/auth/token`,
  {
    credentials: "include",
    cache: "no-store",
  }
);

if (!response.ok) {
  throw new Error("Unable to obtain access token");
}

const result = await response.json();

if (
  typeof result.token !== "string" ||
  result.token.length === 0
) {
  throw new Error("Invalid access token response");
}

const accessToken = result.token;
```

backendOrigin must come from the frontend
configuration.

This example illustrates the token contract.

The final authentication manager should
handle request coordination, errors,
session changes, and token expiration.

## 7. Centralized Application API Client

Protected application requests include:

```http
Authorization: Bearer JWT_ACCESS_TOKEN
```

Example:

```ts
const response = await fetch(
  `${backendOrigin}/api/users/me`,
  {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  }
);

const result = await response.json();
```

JSON mutation requests should include:

```http
Content-Type: application/json
```

A centralized API client should handle:

- Base URL construction.
- Authorization headers.
- JSON serialization.
- Query parameter serialization.
- Response parsing.
- Request cancellation.
- Authentication recovery.
- Application error handling.

Do not add Authorization headers to
unrelated third-party URLs.

## 8. Token Refresh Strategy

JWT access tokens expire after 15 minutes.

Better Auth sessions have a separate
expiration policy.

The proposed access token manager should:

- Keep the access token in memory.
- Obtain a new JWT when necessary.
- Coordinate simultaneous refresh attempts.
- Avoid repeated requests for every
  individual API operation.
- Clear tokens when the session ends.

On an HTTP 401 response, a protected
request may attempt authentication
recovery once.

If a replacement token is obtained,
retry only when the operation can be
safely repeated.

Non-idempotent mutations require special
care because a previous request might
already have been processed.

Do not automatically retry payment
initiation or other sensitive mutations
without checking the current outcome.

## 9. Common TypeScript Response Types

The following types illustrate the
standard application response structure.

```ts
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorSource {
  path: string;
  message: string;
}

export interface ApiFailure {
  success: false;
  message: string;
  errorSources?: ApiErrorSource[];
}
```

Some specialized responses omit data
or use other response structures.

Better Auth responses should use their
own appropriate client types.

Do not apply the standard application
response type indiscriminately to
authentication or payment callback
responses.

## 10. Shared Enumeration Types

```ts
export type UserRole =
  | "admin"
  | "operator"
  | "customer";

export type AccountStatus =
  | "ACTIVE"
  | "INACTIVE";

export type RequestStatus =
  | "REQUESTED"
  | "APPROVED"
  | "REJECTED"
  | "SCHEDULED"
  | "COLLECTED"
  | "AWAITING_PAYMENT"
  | "PAID"
  | "COMPLETED"
  | "CANCELLED";

export type PaymentStatus =
  | "UNPAID"
  | "PENDING"
  | "PAID"
  | "FAILED";

export type PaymentAttemptStatus =
  | "PENDING"
  | "PAID"
  | "FAILED";

export type ProcessingStatus =
  | "PENDING"
  | "PROCESSED";
```

Enum values are case-sensitive.

Do not substitute display labels for
API values.

## 11. Current User Type

```ts
export interface CurrentUser {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  accountStatus: AccountStatus;
}
```

Populate this state using:

GET /api/users/me

Frontend authorization decisions should
use the current backend-validated user.

## 12. Proposed Route Structure

Public routes may include:

```text
/
 /about
 /waste-categories
 /service-areas
 /login
 /register
```

Customer routes may include:

```text
/dashboard/customer
/dashboard/customer/requests
/dashboard/customer/requests/new
/dashboard/customer/requests/:id
/dashboard/customer/payments
/dashboard/customer/notifications
```

Operator routes may include:

```text
/dashboard/operator
/dashboard/operator/requests
/dashboard/operator/requests/:id
/dashboard/operator/notifications
```

Administrator routes may include:

```text
/dashboard/admin
/dashboard/admin/waste-categories
/dashboard/admin/service-areas
/dashboard/admin/recycling-centers
/dashboard/admin/requests
/dashboard/admin/requests/:id
/dashboard/admin/payments
/dashboard/admin/users
/dashboard/admin/operators
/dashboard/admin/notifications
```

These are proposed frontend routes.

They are not backend API endpoints.

The existing payment controller redirects
to the required frontend route:

/payment/result

The existing payment notification links
also use:

/dashboard/customer/requests/:id

Preserve compatibility with these backend
links or coordinate deliberate changes.

## 13. Role-Based Navigation

After successful authentication:

- Customers enter the customer dashboard.
- Operators enter the operator dashboard.
- Administrators enter the administrator
  dashboard.

Protected routes must check authentication
loading state, current account state, and
role eligibility.

Hide navigation items that are not available
to the current role.

Backend authorization remains authoritative
even when a frontend route is hidden.

## 14. Pagination

Standard resource lists return:

```json
{
  "success": true,
  "message": "Records retrieved successfully",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 0,
    "totalPages": 0
  }
}
```

User and active operator management lists
instead return:

```json
{
  "success": true,
  "message": "Users retrieved successfully",
  "data": {
    "users": [],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 0,
      "totalPages": 0
    }
  }
}
```

The zero-result metadata values above are
illustrative; actual totals must be read
from the API response.

The frontend may normalize these structures
within its API service layer.

Do not assume every endpoint uses the
same pagination response.

## 15. Query Parameter Handling

Build query parameters from supported
endpoint-specific fields.

Use URLSearchParams or an equivalent
safe serializer.

Do not submit undefined values or
unsupported fields.

Remember:

- Most resource searches use search.
- Administrator payment searching uses
  searchTerm.
- Notification filters use isRead.
- Administrator resource filters use
  isActive.
- Dashboard endpoints use recentLimit.

Boolean query filters use the strings:

true

false

Omit optional filters when they are not
selected.

Reset pagination appropriately when
searching or filtering.

## 16. Waste Category Integration

Public endpoints:

GET /api/waste-categories

GET /api/waste-categories/:id

Administrator management endpoints:

GET /api/admin/waste-categories

POST /api/admin/waste-categories

GET /api/admin/waste-categories/:id

PATCH /api/admin/waste-categories/:id

DELETE /api/admin/waste-categories/:id

The frontend should display category images,
descriptions, examples, and price per kilogram.

Administrator forms should submit only
supported fields.

Deletion may result in deactivation rather
than permanent removal.

Display the actual operation result.

## 17. Service Area Integration

Public service area endpoints provide
active collection locations.

Use GET /api/service-areas to populate
customer pickup area selection.

Administrator operations use:

/api/admin/service-areas

Do not use inactive service areas in new
collection request forms.

Backend resource eligibility checks
remain authoritative.

## 18. Recycling Center Integration

Active recycling centers are available to
administrators and operators through:

GET /api/recycling-centers

Use the categoryId filter when selecting
eligible recycling centers.

Administrator management operations use:

/api/admin/recycling-centers

The frontend must distinguish recycling
center identifiers from waste category
and waste item identifiers.

## 19. Customer Collection Request Workflow

```mermaid
flowchart TD
    A[Choose Waste Categories] --> B[Enter Estimated Weights]
    B --> C[Select Service Area]
    C --> D[Enter Pickup Details]
    D --> E[Review Request]
    E --> F[Submit Collection Request]
    F --> G[View Request Details]
```

Create requests using:

POST /api/collection-requests

The frontend should validate:

- Bangladesh mobile number.
- At least one waste category.
- Unique waste categories.
- Estimated weight constraints.
- Pickup address.
- Active service area.
- Valid pickup date.
- Available pickup time slot.

The backend uses Asia/Dhaka for
pickup date eligibility.

Pickup dates cannot be in the past
or more than 90 calendar days ahead.

Same-day pickup slots must not have
already started.

## 20. Weight and Fee Handling

Estimated and actual collection weights
support at most two decimal places.

Estimated weights:

0.01–10000 kg per item.

Actual weights:

0–10000 kg per item.

The frontend may calculate estimated
display totals.

However, authoritative category prices,
estimated fees, and final fees are
determined by the backend.

Use the returned pricing fields rather
than assuming frontend estimates remain
current.

## 21. Customer Request History

Use:

GET /api/collection-requests

GET /api/collection-requests/:id

Display:

- Request number.
- Request status.
- Payment status.
- Processing status.
- Pickup preferences.
- Confirmed schedule.
- Waste items.
- Pricing.
- Status history.

Use the backend response to determine
which information is available.

Do not assume every nullable value
already contains a completed operation.

## 22. Customer Cancellation

Use:

PATCH /api/collection-requests/:id/cancel

Payload:

```json
{
  "reason": "Pickup is no longer required"
}
```

Display the cancellation operation only
for potentially eligible requests.

The backend determines whether the
current state allows cancellation.

Require a reason and prevent repeated
submissions while the request is pending.

## 23. Administrator Collection Management

Use:

GET /api/admin/collection-requests

GET /api/admin/collection-requests/:id

Administrator actions include:

- Approve and assign operator.
- Reject collection request.
- Reassign operator.
- Cancel eligible collection request.

Populate operator selection using:

GET /api/admin/operators

This endpoint returns active operators.

Respect the backend's request state and
operator eligibility restrictions.

Refresh affected request and dashboard
data after successful operations.

## 24. Operator Collection Workflow

The operator dashboard should retrieve
assigned requests through:

GET /api/operator/collection-requests

GET /api/operator/collection-requests/:id

The normal workflow is:

1. Review assigned approved request.
2. Confirm pickup schedule.
3. Record actual collected weights.
4. Review backend-calculated final fee.
5. Confirm final fee.
6. Wait for verified customer payment.
7. Process recycling.
8. Complete the collection request.

Each step must use the relevant
backend endpoint.

The frontend must not update request
status directly.

## 25. Operator Scheduling

PATCH /api/operator/collection-requests/:id/schedule

Example payload:

```json
{
  "confirmedDate": "2027-01-15",
  "confirmedTimeSlot": "10:00-12:00"
}
```

The date above is illustrative.

Use a currently eligible pickup date.

Display the confirmed schedule returned
by the backend.

## 26. Actual Waste Collection

PATCH /api/operator/collection-requests/:id/collect

Example payload:

```json
{
  "items": [
    {
      "categoryId": "507f1f77bcf86cd799439011",
      "actualWeight": 6.25
    }
  ],
  "proofImage": "",
  "notes": ""
}
```

Use categoryId for actual collection
operations.

Display the returned final fee and
total actual weight.

Do not independently overwrite the
backend-calculated pricing.

## 27. Final Fee Confirmation

PATCH /api/operator/collection-requests/:id/confirm-fee

Payload:

```json
{}
```

The backend confirms the existing
calculated fee.

Do not provide a manually entered
payment amount.

The customer can initiate payment
when the backend reports an eligible
payment state.

## 28. Customer Payment Flow

```mermaid
flowchart TD
    A[Eligible Collection Request] --> B[Initiate Payment]
    B --> C[Receive Gateway URL]
    C --> D[Redirect to SSLCOMMERZ]
    D --> E[Gateway Callback]
    E --> F[Backend Verification]
    F --> G[Frontend Payment Result]
    G --> H[Retrieve Authoritative Status]
```

Initiate payment through:

POST /api/payments/initiate

Payload:

```json
{
  "requestId": "507f1f77bcf86cd799439015"
}
```

The backend returns a gatewayPageUrl.

Navigate to the URL provided by the
successful backend response.

Do not construct the gateway URL
manually.

Do not initiate multiple payment attempts
through uncontrolled retries.

## 29. Payment Result Page

Required frontend route:

/payment/result

Supported query parameter values:

- success
- failed
- pending
- error

Example:

/payment/result?status=success

Treat the query parameter as an initial
display hint rather than proof of payment.

Retrieve the actual payment or collection
request state using authenticated APIs.

The redirect does not include paymentId
or requestId.

The frontend may preserve non-sensitive
payment identifiers before navigating
to the gateway.

Any preserved identifiers must be
validated through authenticated backend
queries.

When a specific payment cannot be
identified reliably, provide access to
payment and collection request history
instead of guessing which transaction
was completed.

## 30. Payment History

Customer payment endpoints:

GET /api/payments

GET /api/payments/:id

Administrator payment endpoints:

GET /api/admin/payments

GET /api/admin/payments/:id

Use paymentId when retrieving an individual
payment record.

Use requestId when filtering payment
history for a collection request.

Payment attempt status values differ
from collection request payment status
values.

A confirmed paid outcome should be
established from authoritative backend
status and verification information.

## 31. Recycling Processing

PATCH /api/operator/collection-requests/:id/process-recycling

Example payload:

```json
{
  "items": [
    {
      "itemId": "507f1f77bcf86cd799439013",
      "recyclableWeight": 5,
      "nonRecyclableWeight": 1.25,
      "recyclingCenterId": "507f1f77bcf86cd799439014",
      "notes": ""
    }
  ]
}
```

Use itemId from the stored waste
item's identifier.

Do not use categoryId as itemId.

For each item:

recyclableWeight + nonRecyclableWeight
must match the actual collected weight
according to backend precision rules.

Positive recyclable weight requires
an eligible recycling center.

When recyclable weight is zero,
omit recyclingCenterId or send null.

Submit all required waste items.

After successful processing, the
request remains PAID while its
processingStatus becomes PROCESSED.

## 32. Collection Completion

PATCH /api/operator/collection-requests/:id/complete

Example payload:

```json
{
  "notes": "Collection completed"
}
```

Completion requires an eligible paid
and processed request.

The backend sets the final request
status to COMPLETED.

Refresh the request, assigned request
list, notifications, and relevant
dashboard statistics after success.

## 33. Notification Integration

All authenticated roles have access
to their own notifications.

Endpoints:

GET /api/notifications

GET /api/notifications/unread-count

PATCH /api/notifications/read-all

PATCH /api/notifications/:id/read

The unread count can be displayed in
the dashboard navigation.

Avoid excessive polling.

Refresh notification data after relevant
operations and when appropriate user
navigation occurs.

Notification links may be empty.

Treat links as navigation hints and
validate that they resolve to an
appropriate application route.

Do not navigate blindly to arbitrary
external URLs contained in notification
data.

## 34. Dashboard Integration

Role-specific endpoints:

GET /api/customer/dashboard

GET /api/operator/dashboard

GET /api/admin/dashboard

Optional query parameter:

recentLimit

Default: 5.

Allowed range: 1–20.

Dashboards provide request statistics,
environmental statistics, recent
requests, and role-specific information.

The frontend should not invent missing
monthly trends, carbon emission values,
or financial settlement statistics.

The currently implemented dashboard
schemas do not support date-range
filtering.

## 35. Administrator User Management

Use:

GET /api/admin/users

GET /api/admin/users/:id

PATCH /api/admin/users/:id/status

The user list supports filtering by
role and accountStatus.

Account status updates use:

```json
{
  "accountStatus": "INACTIVE"
}
```

Administrator accounts are protected
against ordinary status modification.

Outstanding collection or payment
operations may prevent account
deactivation.

Show the backend response rather than
assuming every requested change succeeds.

## 36. Administrator Operator Provisioning

Use:

POST /api/admin/operators

Payload:

```json
{
  "name": "Example Operator",
  "email": "operator@example.com",
  "password": "REPLACE_WITH_SECURE_PASSWORD"
}
```

Operator password length:

16–128 characters.

Do not submit role or accountStatus.

Do not expose passwords in application
logs, query parameters, analytics, or
persistent client state.

Clear the password input after the
operation completes.

## 37. Error Handling

| HTTP status | Frontend behavior |
|---|---|
| 400 | Display validation or request error |
| 401 | Attempt controlled authentication recovery |
| 403 | Display access denied or inactive account |
| 404 | Display missing resource state |
| 409 | Explain conflict and refresh resource |
| 413 | Display request size error |
| 415 | Display unsupported request format |
| 429 | Respect rate limits |
| 500 | Display generic server error |
| 503 | Display temporary unavailability |

Handle network failures independently
from HTTP error responses.

Do not assume every failed request
contains JSON.

Use the standard errorSources array
when available for form-level errors.

Render server messages as text rather
than trusted HTML.

## 38. Query and Mutation Management

The frontend should centralize server
state management.

Suggested query groups:

- Current user.
- Waste categories.
- Service areas.
- Recycling centers.
- Collection requests.
- Payments.
- Notifications.
- Dashboards.
- Administrator users.
- Active operators.

Include relevant filters, pagination,
resource identifiers, and user scopes
in cache keys.

Invalidate affected queries after
successful mutations.

Clear private cached data when signing
out or switching accounts.

Do not share cached private records
between authenticated users.

## 39. Loading and Empty States

Every asynchronous application view
should support:

- Initial loading state.
- Background refreshing state.
- Empty data state.
- Successful data state.
- Error state.
- Mutation pending state.

Disable repeated submission while
sensitive mutations are pending.

Avoid displaying empty-state messages
before the initial request finishes.

Provide a retry action when appropriate.

## 40. Image Handling

Waste categories accept HTTP or HTTPS
image URLs.

Collection waste images and proof
images accept HTTPS URLs or an empty
string.

The reviewed application API accepts
image URLs rather than defining a
general-purpose image upload endpoint.

Any image hosting or upload integration
must be implemented separately.

Do not expose private image hosting
credentials in the frontend.

## 41. Deployment Considerations

The backend is prepared for Vercel.

Frontend deployment must account for:

- Actual backend origin.
- Better Auth base URL.
- Allowed CORS origin.
- Trusted authentication origins.
- Secure cookies.
- SameSite policy.
- Google OAuth callback URL.
- Payment result route.
- Public gateway callback accessibility.

Separate frontend and backend hosting
domains may introduce cross-site cookie
restrictions.

Possible architectures include:

- Same-site custom domains.
- A carefully configured frontend
  authentication proxy.
- Direct cross-site requests with
  compatible secure cookie settings.

The final architecture has not yet
been selected or runtime verified.

## 42. Integration Verification Checklist

Authentication:

- Registration.
- Email sign-in.
- Google sign-in.
- Session retrieval.
- JWT acquisition.
- Current user retrieval.
- Token expiration recovery.
- Logout.
- Role restrictions.
- Inactive account handling.

Customer:

- Active resource browsing.
- Collection request creation.
- Request history.
- Eligible cancellation.
- Payment initiation.
- Payment result verification.

Administrator:

- Resource management.
- User listing and filtering.
- Operator provisioning.
- Account status management.
- Request approval and assignment.
- Payment review.

Operator:

- Assigned request retrieval.
- Pickup scheduling.
- Actual weight collection.
- Final fee confirmation.
- Recycling processing.
- Request completion.

Shared:

- Notifications.
- Dashboard statistics.
- Pagination.
- Error handling.
- Cache invalidation.
- Responsive interface behavior.

## 43. Related Documentation

- API.md
- AUTHENTICATION.md
- PAYMENT.md
- DEPLOYMENT.md
- TESTING.md

## 44. Implementation Status

This guide is based on the reviewed
backend implementation and proposed
frontend integration architecture.

Frontend routes, cache organization,
authentication state management, and
UI implementation choices remain
subject to frontend development.

The completed backend has not yet
undergone full production deployment
and frontend integration verification.