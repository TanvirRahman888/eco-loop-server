# EcoLoop — Authentication and Authorization

## 1. Overview

EcoLoop uses Better Auth for authentication and
session management, together with JWT-based
authorization for protected application APIs.

Authentication establishes the user's identity
and session.

Authorization determines which application
resources and operations the authenticated
user may access.

The backend supports:

- Email and password authentication.
- Google OAuth authentication.
- Database-backed authentication sessions.
- Short-lived JWT access tokens.
- Role-based access control.
- Account status validation.
- Session ownership validation.
- Session generation validation.
- Resource ownership and assignment restrictions.

## 2. Authentication Architecture

```mermaid
flowchart TD
    A[Frontend Application] --> B[Better Auth]
    B --> C[Authentication Session]
    C --> D[JWT Acquisition]
    D --> E[Protected Application API]
    E --> F[JWT Verification]
    F --> G[Database Session Validation]
    G --> H[Current User Validation]
    H --> I[Role and Resource Authorization]
    I --> J[Business Operation]
```

Better Auth manages authentication-related
database records through a native MongoDB
client.

Application authorization is implemented
through custom Express middleware and
application services.

## 3. Authentication Base URL

Local authentication base URL:

http://localhost:5000/api/auth

Production authentication base URL:

https://YOUR-BACKEND-DOMAIN/api/auth

The production domain must match the
configured authentication origin.

The authentication base path is:

/api/auth

## 4. User Roles

| Role | API value |
|---|---|
| Administrator | admin |
| Operator | operator |
| Customer | customer |

Public registration creates customer accounts.

Operators are provisioned through authorized
administrator operations or controlled
initialization scripts.

Administrator accounts are initialized through
a controlled backend script.

Clients must not be allowed to choose
privileged roles during registration.

## 5. Account Status

Supported account statuses:

- ACTIVE
- INACTIVE

An inactive account cannot access protected
custom application APIs.

New session creation also checks account
eligibility.

Administrator-controlled account status
operations apply session revocation and
session generation safeguards.

Reactivation does not automatically restore
previously revoked sessions.

## 6. Authentication Endpoints

The following Better Auth endpoints are relevant
to frontend integration.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/auth/sign-up/email | Register customer account |
| POST | /api/auth/sign-in/email | Email authentication |
| POST | /api/auth/sign-in/social | Initiate social authentication |
| GET | /api/auth/get-session | Retrieve current session |
| GET | /api/auth/token | Obtain JWT access token |
| GET | /api/auth/jwks | Retrieve public verification keys |
| POST | /api/auth/sign-out | End authentication session |

Google OAuth uses the provider callback route:

/api/auth/callback/google

These endpoints are managed by Better Auth.

Their response formats are not required to
match EcoLoop's custom application response
format.

The JWT token and JWKS endpoints have been
confirmed against the installed JWT plugin.

Other Better Auth endpoint contracts should
be verified against the installed client and
runtime during frontend integration.

## 7. Email Registration

The backend enables email and password
authentication.

Password requirements:

- Minimum 8 characters.
- Maximum 128 characters.

Email verification is not currently required
by the authentication configuration.

Automatic sign-in after successful registration
is enabled.

A typical registration payload includes:

```json
{
  "name": "Example Customer",
  "email": "customer@example.com",
  "password": "EXAMPLE_PASSWORD"
}
```

The configured user model also supports optional
phone and address fields.

Do not submit:

- role
- accountStatus
- sessionGeneration

These fields are controlled by the backend.

The frontend must not treat email verification
as completed unless the authentication system
actually reports that state.

## 8. Email Sign-In

Typical email sign-in payload:

```json
{
  "email": "customer@example.com",
  "password": "EXAMPLE_PASSWORD"
}
```

A successful authentication operation establishes
a Better Auth session.

The browser must preserve the authentication
session cookie.

A session cookie or opaque session token
must not be confused with the JWT access token
required by protected application endpoints.

After sign-in, retrieve a JWT and request the
current application user profile.

## 9. Google OAuth

Google OAuth is configured through:

- GOOGLE_CLIENT_ID
- GOOGLE_CLIENT_SECRET
- BETTER_AUTH_URL

The local Google OAuth callback URL is:

http://localhost:5000/api/auth/callback/google

The intended production callback URL is:

https://YOUR-BACKEND-DOMAIN/api/auth/callback/google

Register the appropriate callback URL in the
Google OAuth configuration.

Frontend social authentication should use the
Better Auth client integration.

Production OAuth behavior must be tested
against the final domain and cookie architecture.

Google client secrets must never be exposed
through frontend environment variables.

## 10. Session Configuration

| Setting | Value |
|---|---|
| Session expiration | 7 days |
| Session update age | 1 day |
| Session freshness age | 1 day |
| Cookie prefix | ecoloop |
| Cookie cache | Disabled |

Sessions are stored in MongoDB.

The session expiration period is different
from the JWT expiration period.

The frontend should obtain a new JWT when
necessary while the underlying authentication
session remains valid.

An expired or revoked authentication session
requires authentication recovery or sign-in.

## 11. JWT Configuration

| Setting | Value |
|---|---|
| Signing algorithm | EdDSA |
| Signing curve | Ed25519 |
| Audience | ecoloop-api |
| Issuer | BETTER_AUTH_URL |
| Access token expiration | 15 minutes |

JWT verification uses JOSE.

Public signing keys are retrieved from:

GET /api/auth/jwks

The signing key implementation is managed
through the Better Auth JWT plugin.

Private signing keys and authentication
secrets must not be exposed to clients.

## 12. JWT Claims

The application JWT payload includes:

| Claim | Purpose |
|---|---|
| sub | JWT subject |
| userId | Authenticated user identifier |
| email | User email |
| role | User role |
| accountStatus | Account status claim |
| sessionId | Associated authentication session |
| iat | Issued-at timestamp |
| exp | Expiration timestamp |
| iss | Token issuer |
| aud | Token audience |

The backend verifies that sub and userId
match.

JWT role and account status claims must
contain supported enumeration values.

The current database role and account status
remain authoritative during custom API
authorization.

Decoding a JWT in the frontend does not
constitute authorization or signature
verification.

## 13. Acquire an Access Token

The installed Better Auth JWT plugin exposes:

GET /api/auth/token

This endpoint requires an authenticated
Better Auth session.

The browser must send the authentication
cookie.

Illustrative response:

```json
{
  "token": "JWT_ACCESS_TOKEN"
}
```

The frontend should validate that the token
response contains a nonempty token.

An alternative JWT acquisition mechanism is
the set-auth-jwt response header produced
by the get-session endpoint.

The initial frontend integration will prefer
the explicit token endpoint.

The installed Better Auth package also
provides the jwtClient plugin.

## 14. Access Protected Application APIs

Protected custom application endpoints
require the Authorization header.

```http
Authorization: Bearer JWT_ACCESS_TOKEN
```

Example:

```http
GET /api/users/me
Authorization: Bearer JWT_ACCESS_TOKEN
```

Do not place access tokens in URL query
parameters.

Do not include tokens in application logs,
analytics events, or error reporting.

## 15. JWT Verification Process

The backend verifies:

1. Token signature.
2. Token issuer.
3. Token audience.
4. Supported signing algorithm.
5. Required standard claims.
6. Token expiration.
7. Custom claim data types.
8. Subject and user ID consistency.
9. Supported role values.
10. Supported account status values.

Cryptographic token verification alone does
not grant access to application operations.

The associated database session and current
user account must also be validated.

## 16. Database Session Validation

After JWT verification, the authentication
service retrieves the associated session.

It checks:

- The session exists.
- The session belongs to the JWT user.
- The session expiration date is valid.
- The session has not expired.

The service then retrieves the current user
record and checks:

- The user exists.
- The account is ACTIVE.
- The current role is supported.
- The session generation matches the
  account generation.

The authenticated request uses current
database user information.

The backend does not rely exclusively on
previously issued role or account status
claims.

## 17. Session Generation

Account and session records support an
internal sessionGeneration field.

For backward compatibility, an undefined
generation value is interpreted as zero.

Valid generation values are nonnegative
safe integers.

Invalid or mismatched generation values
cause custom API authentication to fail.

When an account status operation invalidates
existing sessions, the session generation
mechanism provides an additional consistency
safeguard.

Session creation validates the current
account eligibility and records its generation.

Clients must not create, modify, or select
session generation values.

Generation validation is explicitly implemented
in the custom API authentication service.

Equivalent enforcement across every native
Better Auth endpoint requires further runtime
verification.

## 18. Current Application User Profile

GET /api/users/me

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

This endpoint should be used to establish
the current application role after successful
authentication.

The response does not expose the internal
session identifier.

The endpoint disables private response caching.

## 19. Role-Based Access Control

| Resource | Customer | Operator | Admin |
|---|---|---|---|
| Own profile | Yes | Yes | Yes |
| Own notifications | Yes | Yes | Yes |
| Customer requests | Own only | No | Through admin APIs |
| Operator requests | No | Assigned only | Through admin APIs |
| Customer payments | Own only | No | Through admin APIs |
| Customer dashboard | Yes | No | No |
| Operator dashboard | No | Yes | No |
| Admin dashboard | No | No | Yes |
| Resource management | No | No | Yes |
| User management | No | No | Yes |
| Operator provisioning | No | No | Yes |

Public waste category and service area
endpoints do not require authentication.

Active recycling center endpoints require
administrator or operator access.

Frontend route guards improve the user
experience but do not replace backend
authorization.

## 20. Administrator Security

Direct Better Auth administrator plugin
permissions are restricted for all EcoLoop
roles.

Public administrator plugin endpoints
are explicitly disabled by the backend
configuration.

Administrator account operations are
performed through dedicated EcoLoop APIs.

Relevant endpoints:

GET /api/admin/users

GET /api/admin/users/:id

PATCH /api/admin/users/:id/status

GET /api/admin/operators

POST /api/admin/operators

Operator creation is performed through
controlled server-side provisioning.

The frontend must not attempt to bypass
these routes using Better Auth administrator
plugin endpoints.

## 21. Cookie Security

Production cookie settings include:

- HTTP-only cookies.
- Secure cookies.
- Configurable SameSite policy.
- Root cookie path.

Supported configuration values:

```dotenv
AUTH_COOKIE_SAME_SITE=lax
```

or:

```dotenv
AUTH_COOKIE_SAME_SITE=none
```

The default value is lax.

The none policy requires production secure
cookie configuration.

SameSite=None does not guarantee that
cross-site cookies will work in every
browser.

Third-party cookie restrictions may prevent
authentication between separate sites.

The final deployment architecture must
be tested before release.

## 22. CORS and Trusted Origins

The backend uses the configured CLIENT_URL
as its allowed frontend origin.

Credentialed browser requests are enabled.

Better Auth trusted origins include:

- CLIENT_URL
- BETTER_AUTH_URL

Use exact configured origins.

Production origins must use HTTPS.

Do not disable origin validation or CSRF
protection to resolve integration problems.

## 23. Authentication Rate Limiting

| Operation | Limit | Window |
|---|---|---|
| Express authentication requests | 300 | 15 minutes |
| Better Auth default | 100 | 60 seconds |
| Email sign-in | 5 | 60 seconds |
| Email registration | 5 | 60 seconds |

Authentication rate limits currently use
instance-local memory storage.

HTTP 429 must be handled without immediate
uncontrolled retry attempts.

Deployment-wide rate limiting and trusted
client IP detection require further
verification.

## 24. Authentication Error Handling

### HTTP 401

Possible causes include:

- Missing access token.
- Invalid access token.
- Expired access token.
- Missing or revoked session.
- Expired session.
- Session ownership mismatch.
- Session generation mismatch.
- Missing user account.

The frontend may attempt a controlled
token refresh when an authentication session
remains valid.

If recovery fails, clear authentication
state and redirect to sign-in.

### HTTP 403

Possible causes include:

- Inactive account.
- Invalid current user role.
- Insufficient role permissions.

A 403 response must not automatically
trigger repeated token refresh attempts.

### HTTP 429

An authentication rate limit has been
exceeded.

Respect available retry guidance and
avoid repeated automatic requests.

## 25. Sign-Out

Use Better Auth's sign-out operation to
invalidate the authentication session.

After sign-out:

1. Clear the in-memory access token.
2. Clear cached private application data.
3. Reset the current user state.
4. Redirect to an appropriate public page.

If the sign-out request fails, clear
local sensitive state but do not claim
that the server session was revoked.

The custom authentication service rejects
JWTs associated with missing or revoked
sessions.

## 26. Frontend Token Storage

The proposed frontend implementation
will keep JWT access tokens in memory.

Avoid storing access tokens in persistent
browser storage unless a separately
reviewed architecture requires it.

The authentication session cookie is
managed by Better Auth and the browser.

Do not attempt to read an HTTP-only
cookie through JavaScript.

A page reload may require obtaining a
new access token from the existing session.

## 27. Authentication Testing

The backend includes an authentication
test client that supports:

- Cookie preservation.
- JSON requests.
- Origin headers.
- Bearer tokens.
- Manual redirect handling.
- Request timeouts.

The JWT verification command is:

npm run auth:jwt-check

It requires TEST_JWT to contain an
appropriate access token.

This command verifies JWT cryptographic
and custom claim requirements.

It does not independently verify the
current database session, account status,
or resource permissions.

Do not commit or share TEST_JWT values.

Comprehensive authentication testing
must also cover account deactivation,
session revocation, role restrictions,
browser cookies, and OAuth behavior.

## 28. Verification Status

The authentication architecture,
configuration, JWT verification service,
session validation service, and relevant
plugin source have been reviewed.

The completed implementation still
requires runtime verification of:

- Production browser authentication.
- Google OAuth redirects.
- Session revocation across concurrent requests.
- Native Better Auth session generation behavior.
- Vercel proxy client IP identification.
- Deployment-wide authentication rate limiting.
- Full frontend authentication integration.