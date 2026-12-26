# EcoLoop — Backend Deployment Guide

## 1. Overview

EcoLoop's backend is prepared for deployment
to Vercel using an Express application
configuration.

The intended production architecture includes:

- Vercel backend hosting.
- Node.js 24.x.
- MongoDB Atlas.
- Better Auth authentication.
- Google OAuth.
- SSLCOMMERZ payment integration.
- A separately deployed frontend application.

Deployment configuration is implemented.

Actual production execution and release
readiness remain subject to verification.

## 2. Deployment Architecture

```mermaid
flowchart TD
    A[Frontend Application] --> B[Vercel Express Backend]
    B --> C[Application Services]
    B --> D[Better Auth]
    C --> E[MongoDB Atlas]
    D --> E
    D --> F[Google OAuth]
    C --> G[SSLCOMMERZ]
    G --> B
```

The application uses both Mongoose and
a native MongoDB authentication client.

Both clients use the configured database.

## 3. Runtime Requirements

| Component | Requirement |
|---|---|
| Node.js | 24.x |
| Package manager | npm |
| Framework | Express |
| Language | TypeScript |
| Database | Transaction-capable MongoDB |
| Hosting | Vercel |

The repository includes a .nvmrc file
containing:

```text
24
```

The package.json engine requirement is:

```json
{
  "engines": {
    "node": "24.x"
  }
}
```

The intended runtime must also be available
in the selected Vercel project.

## 4. Application Entry Points

| File | Purpose |
|---|---|
| src/app.ts | Express application configuration |
| src/index.ts | Traditional Node.js server startup |
| dist/app.js | Compiled Express application |
| dist/index.js | Compiled traditional server entry point |

The local development server uses src/index.ts.

Traditional compiled startup uses dist/index.js.

The intended Vercel entry point is the
exported Express application in src/app.ts.

Actual Vercel entry-point detection and
bundling must be verified during deployment.

## 5. Vercel Configuration

The repository contains vercel.json:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "express"
}
```

The configuration intentionally avoids
unnecessary legacy routing definitions.

Verify the actual framework detection,
entry point, build behavior, and function
runtime in the deployment environment.

Do not assume successful local compilation
guarantees successful Vercel execution.

## 6. Repository Preparation

Before deployment:

```bash
npm ci
npm run typecheck
npm run build
```

Verify repository status:

```bash
git status
```

The deployment branch should contain all
intended source and documentation changes.

Do not commit:

- .env
- Private credentials.
- Authentication tokens.
- node_modules.
- dist.
- Local Vercel project configuration.
- Temporary test output files.

The repository includes .gitignore
protections for these common local files.

## 7. Vercel Project Setup

The intended setup procedure is:

1. Sign in to Vercel.
2. Import the EcoLoop backend repository.
3. Select the appropriate repository root.
4. Verify Express framework configuration.
5. Select the supported Node.js runtime.
6. Configure production environment variables.
7. Review deployment protection settings.
8. Deploy only after database prerequisites
   have been satisfied.

Repository:

https://github.com/TanvirRahman888/eco-loop-server

Vercel interface options and framework
behavior should be verified against the
actual deployment project.

Avoid automatically promoting an
unverified deployment to production.

## 8. Production Environment Variables

Configure the following application
environment variables.

| Variable | Production value |
|---|---|
| NODE_ENV | production |
| CLIENT_URL | Actual HTTPS frontend origin |
| SERVER_URL | Actual HTTPS backend origin |
| MONGODB_URI | Intended MongoDB connection string |
| DB_NAME | Intended application database |
| BETTER_AUTH_SECRET | Secure authentication secret |
| BETTER_AUTH_URL | Actual authentication issuer origin |
| AUTH_COOKIE_SAME_SITE | lax or none |
| GOOGLE_CLIENT_ID | Google OAuth client ID |
| GOOGLE_CLIENT_SECRET | Google OAuth client secret |
| SSLCOMMERZ_STORE_ID | Sandbox store ID initially |
| SSLCOMMERZ_STORE_PASSWORD | Sandbox store password initially |
| SSLCOMMERZ_IS_LIVE | false initially |
| SSLCOMMERZ_CALLBACK_BASE_URL | Actual HTTPS callback origin |

PORT is available for traditional server
startup and defaults to 5000.

The Vercel hosting environment manages
its own HTTP server lifecycle.

Administrator and operator initialization
variables are needed only for their
respective initialization scripts.

Do not unnecessarily store initialization
passwords in the hosted application
environment.

## 9. Production URL Configuration

Illustrative configuration:

```dotenv
NODE_ENV=production

CLIENT_URL=https://YOUR-FRONTEND-DOMAIN
SERVER_URL=https://YOUR-BACKEND-DOMAIN

BETTER_AUTH_URL=https://YOUR-BACKEND-DOMAIN

SSLCOMMERZ_CALLBACK_BASE_URL=https://YOUR-BACKEND-DOMAIN
```

Replace all placeholders.

Configured base URLs must be origins
without credentials, extra paths,
query parameters, or fragments.

Production URLs must use HTTPS.

The JWT issuer must match the
authentication origin.

Do not append /api/auth to
BETTER_AUTH_URL.

Do not append /api/payments to
SSLCOMMERZ_CALLBACK_BASE_URL.

## 10. MongoDB Prerequisites

The database deployment must support:

- MongoDB transactions.
- Required application collections.
- Required unique and partial indexes.
- Appropriate authentication collections.
- Secure application database access.

The configured DB_NAME must refer to
the intended application database.

Production credentials should follow
least-privilege access principles.

Avoid granting broad administrative
database privileges unnecessarily.

Configure network access for the chosen
hosting architecture.

Do not assume that a local IP allowlist
automatically permits Vercel connectivity.

Verify the hosting provider's network
configuration and applicable MongoDB
Atlas access requirements.

## 11. Application Database Indexes

Production Mongoose configuration
disables automatic index and collection
creation.

Required application indexes must be
initialized explicitly.

The initialization script includes:

- Explicit --apply authorization.
- Additional --confirm-production
  authorization in production mode.
- Connected database name verification.
- Processing of all six application models.
- Controlled connection cleanup.

The supported application models are:

- WasteCategory
- ServiceArea
- RecyclingCenter
- CollectionRequest
- Payment
- Notification

## 12. Controlled Index Initialization

WARNING:

The following commands are operational
database maintenance commands.

They are not part of ordinary documentation
or local build verification.

Review the intended database, credentials,
existing data, and index definitions
before execution.

Compile the application first:

```bash
npm run build
```

For an explicitly selected non-production
application database:

```bash
npm run db:init-indexes -- --apply
```

For an intentionally configured production
database:

```bash
npm run db:init-indexes -- --apply --confirm-production
```

The production command also requires
the process environment to contain the
correct production configuration.

The script creates application collections
and declared indexes.

It does not provide an atomic migration
across all models.

A failure may occur after some models
have already been initialized.

Review duplicate data, permissions,
and existing index conflicts before retrying.

Do not run this command against an
unverified database.

## 13. Authentication Database Indexes

Better Auth manages its own authentication
collections through the MongoDB adapter.

Application model initialization does not
replace authentication index verification.

Inspect authentication indexes using:

```bash
npm run db:auth-indexes
```

This is an inspection command.

It must still use the intended
authentication database configuration.

Review the actual indexes for user,
session, account, verification, and
JWKS collections.

Confirm the required uniqueness and
lookup constraints.

Automatic adapter behavior is not
sufficient evidence that all required
indexes were created successfully.

## 14. Serverless Initialization

The backend includes:

src/config/initializeDatabase.ts

The initialization mechanism:

1. Reuses an available Mongoose connection.
2. Connects the authentication database client.
3. Checks both database health functions.
4. Marks the application ready.
5. Shares initialization work between
   concurrent requests in the same instance.

Initialization failures clear the shared
initialization promise.

Later requests may attempt initialization
again.

Connections are reused within an execution
instance, not across every Vercel instance.

The initialized fast path checks Mongoose
connection state but does not independently
recheck authentication database health on
every request.

Recovery behavior requires deployment testing.

## 15. Database Readiness Middleware

The backend includes:

src/middlewares/ensureDatabaseReady.ts

When the VERCEL environment variable
equals 1, the middleware is mounted
before the main /api handlers.

It ensures database initialization
before protected application operations
and authentication routes are processed.

Initialization failures return HTTP 503.

Example:

```json
{
  "success": false,
  "message": "Database is temporarily unavailable"
}
```

The response disables caching.

Do not manually set VERCEL=1 in the
ordinary local development environment.

Verify that the actual hosted environment
provides the expected runtime marker.

## 16. Health Endpoint Verification

Endpoint:

GET /api/health

Example PowerShell request:

```powershell
Invoke-RestMethod `
    -Uri "https://YOUR-BACKEND-DOMAIN/api/health"
```

A healthy application should return:

- HTTP 200.
- Application database connected.
- Authentication database connected.
- Application readiness true.
- Current execution instance uptime.
- Timestamp.

An unavailable application returns
HTTP 503.

A serverless initialization failure
may produce a simplified response
before the health handler executes.

The root endpoint alone does not
prove that the database is ready.

## 17. Better Auth Production Configuration

Required configuration includes:

- BETTER_AUTH_SECRET.
- BETTER_AUTH_URL.
- CLIENT_URL.
- Secure cookie settings.
- Trusted authentication origins.
- Valid authentication database access.

The backend enforces a minimum
authentication secret length of
32 characters.

Generate a new secret only when
appropriate for a new environment.

Changing an existing secret can
affect active sessions and protected
authentication data.

Do not rotate it casually.

## 18. Authentication Domain Architecture

Possible deployment architectures include:

### Same-Site Custom Domains

Example:

- app.example.com
- api.example.com

This architecture can reduce third-party
cookie compatibility problems.

Credentialed cross-origin requests and
correct CORS settings remain necessary.

### Separate Hosting Domains

Separate frontend and backend hosting
sites may require:

```dotenv
AUTH_COOKIE_SAME_SITE=none
```

Secure cookies are mandatory.

Some browsers may still block these
cookies as third-party cookies.

### Frontend Authentication Proxy

A carefully configured same-origin
frontend proxy may avoid some cross-site
cookie restrictions.

This architecture requires coordinated
authentication URL, proxy, cookie,
OAuth, and redirect configuration.

The final architecture has not yet
been selected.

## 19. Cookie Configuration

Supported values:

```dotenv
AUTH_COOKIE_SAME_SITE=lax
```

or:

```dotenv
AUTH_COOKIE_SAME_SITE=none
```

The default policy is lax.

The none policy is accepted only in
production mode by the current
environment validator.

Production cookies use secure and
HTTP-only settings.

Do not weaken trusted origins or
disable CSRF protection to resolve
authentication problems.

Test real browser behavior.

## 20. Google OAuth Configuration

Configure the appropriate Google
OAuth credentials.

The intended backend callback URL is:

https://YOUR-BACKEND-DOMAIN/api/auth/callback/google

The callback must match the final
authentication deployment architecture.

Verify:

- Authorized redirect configuration.
- Correct OAuth client credentials.
- Production HTTPS origins.
- Authentication session cookies.
- Post-authentication redirects.
- Current user retrieval.

Google OAuth client secrets must
remain server-side.

## 21. SSLCOMMERZ Deployment Configuration

Initially use sandbox mode:

```dotenv
SSLCOMMERZ_IS_LIVE=false
```

Configure the actual HTTPS callback
base origin.

Expected callback endpoints:

- /api/payments/success
- /api/payments/fail
- /api/payments/cancel
- /api/payments/ipn

All four use POST.

Ensure deployment protection does
not prevent legitimate gateway access.

The frontend must implement:

/payment/result

See PAYMENT.md for additional
integration and verification requirements.

## 22. Reverse Proxy and Rate Limiting

The application implements request
rate limiting through Express and
Better Auth.

Current rate limit storage is local
to each execution instance.

This does not provide globally
distributed request quotas.

Trusted client IP identification
behind Vercel remains unresolved.

The application intentionally avoids
unrestricted Express proxy trust.

Do not enable:

```ts
app.set("trust proxy", true);
```

without a reviewed deployment-specific
trust configuration.

Verify the actual forwarding headers,
trusted proxy architecture, and client
identity behavior before release.

## 23. Logging and Sensitive Information

Application request logging avoids
request URLs, query strings, headers,
cookies, and request bodies.

Do not add logs containing:

- Database connection strings.
- Authentication secrets.
- JWT access tokens.
- Session cookies.
- User passwords.
- Payment gateway credentials.
- Raw sensitive gateway payloads.

Review Vercel runtime logs for
unexpected sensitive information.

## 24. Deployment Verification

After deploying a controlled test
environment, verify:

- [ ] Build completed successfully.
- [ ] Correct Node.js runtime selected.
- [ ] Express entry point detected.
- [ ] Root endpoint returns HTTP 200.
- [ ] Health endpoint reports readiness.
- [ ] Both database clients connect.
- [ ] Required application indexes exist.
- [ ] Required authentication indexes exist.
- [ ] Public resource endpoints respond.
- [ ] Authentication routes respond.
- [ ] JWKS endpoint responds.
- [ ] JWT acquisition succeeds.
- [ ] Protected profile request succeeds.
- [ ] Role restrictions are enforced.
- [ ] Database initialization works on cold starts.
- [ ] Concurrent initialization is safe.
- [ ] Database recovery behavior is acceptable.

## 25. Deployment Troubleshooting

### Application Fails to Start

Review:

- Environment variable names.
- Required environment values.
- Node.js runtime.
- TypeScript build.
- Express entry-point detection.
- Dependency installation.

### HTTP 503

Review:

- Database connectivity.
- MongoDB network access.
- Database credentials.
- Authentication database connectivity.
- Serverless initialization logs.
- Function execution limits.

### Browser Authentication Fails

Review:

- CLIENT_URL.
- BETTER_AUTH_URL.
- CORS.
- Trusted origins.
- Cookie policy.
- Browser third-party cookie restrictions.
- OAuth callback configuration.

### Payment Callback Fails

Review:

- Gateway environment.
- Callback base URL.
- Callback endpoint accessibility.
- Deployment protection.
- Gateway credentials.
- Payment verification results.

Do not bypass security checks as a
general troubleshooting measure.

## 26. Rollback Considerations

Maintain a known working deployment
and its associated source commit.

If a release introduces a regression,
review rollback options before changing
database records.

Rolling back application code does
not automatically roll back:

- Database index changes.
- Authentication migrations.
- Account changes.
- Collection request updates.
- Payment transactions.
- Notification records.

Payment and database reconciliation
must be handled carefully.

Never delete verified payment records
merely to simplify a deployment rollback.

## 27. Production Release Checklist

- [ ] Original project requirements verified.
- [ ] Intended production environment selected.
- [ ] Production credentials configured.
- [ ] Database permissions reviewed.
- [ ] Application indexes initialized.
- [ ] Authentication indexes verified.
- [ ] Serverless execution verified.
- [ ] Database recovery tested.
- [ ] Browser authentication verified.
- [ ] Google OAuth verified.
- [ ] Proxy trust configuration reviewed.
- [ ] Client IP identification verified.
- [ ] Rate limiting behavior reviewed.
- [ ] Payment sandbox workflow verified.
- [ ] Callback accessibility verified.
- [ ] Payment consistency verified.
- [ ] Frontend integration verified.
- [ ] End-to-end project testing completed.
- [ ] Sensitive logs reviewed.
- [ ] Rollback procedure reviewed.

Live payment activation requires a
separate release decision.

## 28. Current Deployment Status

The repository contains deployment
configuration, environment validation,
serverless initialization, request
protection, and database index
initialization tooling.

The Vercel deployment configuration
has been committed and pushed.

Actual production deployment, runtime
verification, domain architecture,
database index enforcement, and
complete frontend integration remain
outstanding.

The application must not be described
as fully production-ready until the
release requirements have been verified.