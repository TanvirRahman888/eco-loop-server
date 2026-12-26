# EcoLoop — Backend API

EcoLoop is a waste collection and recycling management
platform designed to connect customers, waste collection
operators, recycling centers, and administrators through
a centralized digital system.

This repository contains the REST API, authentication,
database models, collection request management, payment
integration, notification system, recycling operations,
and dashboard analytics for the EcoLoop platform.

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js 24.x | JavaScript runtime |
| TypeScript | Type-safe backend development |
| Express.js | REST API framework |
| MongoDB | Application database |
| Mongoose | Application data modeling |
| Better Auth | Authentication and session management |
| JOSE | JWT verification |
| Google OAuth | Social authentication |
| Zod | Request validation |
| SSLCOMMERZ | Payment gateway integration |
| Helmet | HTTP security headers |
| Express Rate Limit | Request rate limiting |
| Morgan | HTTP request logging |
| Vercel | Intended backend deployment platform |

## Core Features

### Authentication and Authorization

- Email and password authentication
- Google OAuth authentication
- JWT-based API authorization
- Role-based access control
- Account status validation
- Session expiration and revocation checks
- Secure production cookie configuration
- Authentication request rate limiting

### Customer Features

- Access active waste categories
- Access available service areas
- Submit waste collection requests
- View personal collection request history
- Cancel eligible collection requests
- Initiate SSLCOMMERZ payments
- View personal payment history
- Receive and manage personal notifications
- View customer dashboard statistics

### Operator Features

- View assigned collection requests
- Schedule waste collection
- Record collected waste information
- Confirm final collection fees
- Record recycling and waste processing results
- Complete eligible collection requests
- View active recycling centers
- Receive and manage personal notifications
- View operator dashboard statistics

### Administrator Features

- Manage waste categories
- Manage service areas
- Manage recycling centers
- Review collection requests
- Approve or reject collection requests
- Assign and reassign operators
- Cancel eligible collection requests
- Review payment records
- View registered users
- Create operator accounts
- Manage eligible account statuses
- View administrator dashboard statistics

## User Roles

| Role | Responsibilities |
|---|---|
| Customer | Request waste collection and complete payments |
| Operator | Collect, process, and record waste |
| Administrator | Manage platform resources and operations |

Public registration creates customer accounts.

Operator accounts are created through authorized
administrator operations or initialization scripts.

Administrator initialization is performed through
a controlled backend script.

## Collection Request Lifecycle

```mermaid
flowchart TD
    A[REQUESTED] --> B[APPROVED]
    A --> C[REJECTED]
    B --> D[SCHEDULED]
    D --> E[COLLECTED]
    E --> F[AWAITING_PAYMENT]
    F --> G[PAID]
    G --> H[Recycling Processing]
    H --> I[COMPLETED]
```

Cancellation is supported for eligible requests
according to the backend business rules.

Recycling processing is tracked separately from the
collection request status. A successfully processed
request remains PAID until the completion operation
is performed.

## Project Structure

```text
ecoloop-server/
├── src/
│   ├── config/
│   ├── constants/
│   ├── controllers/
│   ├── interfaces/
│   ├── lib/
│   ├── middlewares/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── testing/
│   ├── types/
│   ├── utils/
│   ├── validations/
│   ├── app.ts
│   └── index.ts
├── docs/
├── .env.example
├── .gitignore
├── .nvmrc
├── package.json
├── package-lock.json
├── tsconfig.json
├── vercel.json
└── README.md
```

### Architecture

The application follows a layered backend architecture:

```text
Client Application
        |
Express Routes
        |
Authentication and Authorization
        |
Request Validation
        |
Controllers
        |
Business Services
        |
Database Models
        |
MongoDB
```

Better Auth manages authentication-related records
using a native MongoDB client.

Mongoose manages application-specific database models.

Both clients use the configured MongoDB database.

## Database Models

| Model | Responsibility |
|---|---|
| WasteCategory | Waste category information |
| ServiceArea | Supported collection locations |
| RecyclingCenter | Recycling facility information |
| CollectionRequest | Waste collection lifecycle |
| Payment | Payment attempts and verified transactions |
| Notification | Personal user notifications |

Authentication-related collections are managed
separately through Better Auth.

## Installation

### Prerequisites

- Node.js 24.x
- npm
- Git
- MongoDB Atlas or a compatible MongoDB deployment
- Google OAuth credentials
- SSLCOMMERZ sandbox credentials

MongoDB must support transactions because several
collection, payment, recycling, and account-management
operations require transactional database consistency.

### Clone the Repository

```bash
git clone https://github.com/TanvirRahman888/eco-loop-server.git
cd eco-loop-server
```

### Install Dependencies

```bash
npm ci
```

### Configure Environment Variables

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

For Linux or macOS:

```bash
cp .env.example .env
```

Complete the required environment variables using
your own database, authentication, OAuth, and
payment gateway credentials.

Do not commit the actual `.env` file.

## Environment Variables

| Variable | Description |
|---|---|
| PORT | Local HTTP server port |
| NODE_ENV | Application runtime environment |
| CLIENT_URL | Frontend origin |
| SERVER_URL | Backend origin |
| MONGODB_URI | MongoDB connection string |
| DB_NAME | Application database name |
| BETTER_AUTH_SECRET | Authentication secret |
| BETTER_AUTH_URL | Better Auth base origin |
| AUTH_COOKIE_SAME_SITE | Cookie policy: lax or none |
| GOOGLE_CLIENT_ID | Google OAuth client identifier |
| GOOGLE_CLIENT_SECRET | Google OAuth client secret |
| SSLCOMMERZ_STORE_ID | Payment gateway store identifier |
| SSLCOMMERZ_STORE_PASSWORD | Payment gateway store password |
| SSLCOMMERZ_IS_LIVE | Live payment mode flag |
| SSLCOMMERZ_CALLBACK_BASE_URL | Payment callback base origin |
| ADMIN_NAME | Initial administrator name |
| ADMIN_EMAIL | Initial administrator email |
| ADMIN_PASSWORD | Initial administrator password |
| OPERATOR_NAME | Initial operator name |
| OPERATOR_EMAIL | Initial operator email |
| OPERATOR_PASSWORD | Initial operator password |

Administrator and operator initialization variables
are required only when running the corresponding
initialization scripts.

Generate a strong authentication secret for a new
installation:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Store the generated secret securely.

Do not regenerate an existing deployment secret
without planning for authentication session
invalidation and related effects.

## Development

Start the development server:

```bash
npm run dev
```

Default local backend URL:

```text
http://localhost:5000
```

Default API base URL:

```text
http://localhost:5000/api
```

Default frontend origin:

```text
http://localhost:3000
```

## Production Build

Check TypeScript:

```bash
npm run typecheck
```

Compile the application:

```bash
npm run build
```

Start the compiled application on a traditional
Node.js host:

```bash
npm start
```

Vercel manages the HTTP server lifecycle separately.

## API Overview

All custom API routes except the root endpoint
use the `/api` prefix.

| Module | Base Path |
|---|---|
| Health | /api/health |
| Authentication | /api/auth |
| User Profile | /api/users |
| Waste Categories | /api/waste-categories |
| Admin Waste Categories | /api/admin/waste-categories |
| Service Areas | /api/service-areas |
| Admin Service Areas | /api/admin/service-areas |
| Recycling Centers | /api/recycling-centers |
| Admin Recycling Centers | /api/admin/recycling-centers |
| Customer Requests | /api/collection-requests |
| Admin Requests | /api/admin/collection-requests |
| Operator Requests | /api/operator/collection-requests |
| Customer Payments | /api/payments |
| Admin Payments | /api/admin/payments |
| Payment Callbacks | /api/payments |
| Notifications | /api/notifications |
| Customer Dashboard | /api/customer/dashboard |
| Operator Dashboard | /api/operator/dashboard |
| Admin Dashboard | /api/admin/dashboard |
| Admin Users | /api/admin/users |
| Admin Operators | /api/admin/operators |

## API Authentication

Protected custom API endpoints require a valid
JWT access token in the Authorization header.

```http
Authorization: Bearer YOUR_ACCESS_TOKEN
```

The backend verifies the token, session ownership,
session expiration, current account status,
session generation, and current user role.

Access to customer and operator records is
subject to ownership and assignment restrictions.

## API Response Format

Successful application response:

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

Some endpoints may include additional response
metadata.

Standard application error response:

```json
{
  "success": false,
  "message": "Request failed",
  "errorSources": []
}
```

Better Auth endpoints, rate-limit responses,
payment callbacks, and other specialized responses
may use different response structures.

## Health Check

```http
GET /api/health
```

The health endpoint checks application database
connectivity, authentication database connectivity,
and server readiness.

Expected healthy HTTP status:

```text
200 OK
```

Expected healthy response structure:

```json
{
  "success": true,
  "message": "EcoLoop API is running successfully",
  "data": {
    "server": "running",
    "database": "connected",
    "authenticationDatabase": "connected",
    "ready": true,
    "uptime": 120,
    "timestamp": "2026-12-27T00:00:00.000Z"
  }
}
```

The uptime and timestamp values are illustrative.

An unavailable application returns HTTP 503.

## Available Commands

| Command | Purpose |
|---|---|
| npm run dev | Start development server |
| npm run typecheck | Validate TypeScript |
| npm run build | Compile TypeScript |
| npm start | Start compiled Node.js server |
| npm run db:check | Validate database models |
| npm run db:integration | Database integration verification |
| npm run db:auth-indexes | Inspect authentication indexes |
| npm run db:init-indexes | Explicit application index initialization |
| npm run auth:migrate | Migrate legacy authentication user fields |
| npm run auth:jwt-check | Verify JWT authentication |
| npm run auth:init-admin | Initialize an administrator |
| npm run auth:init-operator | Initialize an operator |
| npm run auth:integration | Authentication integration verification |

Database migration, account initialization, and
index creation commands can modify database state.

Review the intended environment before running them.

Integration scripts must be reviewed for database
isolation before execution.

## Administrator Initialization

Configure the required administrator environment
variables and run:

```bash
npm run auth:init-admin
```

This command must be executed only by an authorized
project maintainer against the intended database.

## Payment Integration

EcoLoop integrates SSLCOMMERZ for collection payments.

The payment module includes:

- Payment initiation
- Payment attempt tracking
- Gateway transaction validation
- Payment success handling
- Payment failure handling
- Payment cancellation handling
- Instant Payment Notification handling
- Customer payment history
- Administrator payment queries
- Payment consistency safeguards

Sandbox mode should be used during development
and initial deployment verification.

```dotenv
SSLCOMMERZ_IS_LIVE=false
```

Live payment processing must not be enabled until
gateway requirements, credentials, callbacks, and
payment consistency have been fully verified.

## Security Features

- Environment configuration validation
- Production HTTPS enforcement
- HTTP-only authentication cookies
- Configurable SameSite cookie policy
- Restricted trusted origins
- JWT verification
- Role-based permissions
- Ownership and assignment validation
- Account status checks
- Request validation
- Request rate limiting
- Payment callback body validation
- Sanitized application error responses
- Sensitive environment file protection
- Transactional database operations
- Controlled administrator account provisioning

## Vercel Deployment

The repository includes an Express framework
configuration for Vercel.

The intended deployment runtime is Node.js 24.x.

Serverless database initialization is designed to
reuse connections within each function instance.

Production deployment requires:

- Valid production environment variables
- HTTPS frontend and backend origins
- MongoDB transaction support
- Required database indexes
- Compatible browser authentication configuration
- Google OAuth callback configuration
- Publicly accessible SSLCOMMERZ callback endpoints
- Verified proxy and client IP behavior

Production application index creation is explicitly
controlled rather than automatically performed
by Mongoose.

Index initialization must be completed and verified
against the intended database before release.

## Testing and Deployment Status

The backend has undergone TypeScript compilation,
production build verification, selected API tests,
and payment regression testing during development.

Comprehensive runtime verification remains necessary
for the completed implementation.

Outstanding deployment checks include:

- Vercel serverless execution
- Production database index enforcement
- Distributed rate limiting
- Reverse proxy client IP identification
- Browser authentication compatibility
- Google OAuth production flow
- SSLCOMMERZ sandbox callback verification
- Notification and recycling integration testing
- Dashboard aggregation verification
- Full frontend-to-backend integration testing

The deployment configuration is implemented, but
production readiness is not yet fully verified.

## Documentation

The following documentation provides detailed
information about the EcoLoop backend implementation.

| Documentation | Description |
|---|---|
| [API Reference](docs/API.md) | Complete REST API endpoint reference, request payloads, validation rules, and response contracts |
| [Authentication](docs/AUTHENTICATION.md) | Authentication, JWTs, sessions, role-based access, and account security |
| [Frontend Integration](docs/FRONTEND-INTEGRATION.md) | Proposed frontend architecture and backend integration workflows |
| [Payment Integration](docs/PAYMENT.md) | SSLCOMMERZ configuration, payment verification, callbacks, and payment consistency |
| [Deployment Guide](docs/DEPLOYMENT.md) | Vercel configuration, environment variables, database indexes, and release prerequisites |
| [Testing Guide](docs/TESTING.md) | Testing procedures, database isolation, regression checks, and release acceptance criteria |

The API reference documents 62 custom production
endpoints and four development-only authorization
endpoints.

Better Auth's internally registered endpoints
are documented separately.

Implementation completion and runtime verification
are tracked independently throughout the documentation.

## Project

EcoLoop — Waste Collection and Recycling Management
Platform.

Backend repository:

https://github.com/TanvirRahman888/eco-loop-server