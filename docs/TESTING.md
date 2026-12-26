# EcoLoop — Testing and Verification Guide

## 1. Purpose

This document describes the backend testing
strategy, available verification scripts,
database isolation requirements, completed
development checks, and outstanding tests.

Implementation completion and runtime
verification are tracked separately.

Passing TypeScript compilation does not
prove that every business operation works
correctly in production.

## 2. Testing Strategy

The project uses several verification layers:

- TypeScript type checking.
- Production compilation.
- Database model verification.
- Database integration testing.
- Authentication verification.
- Manual API smoke testing.
- Payment regression testing.
- Payment gateway sandbox testing.
- Transaction consistency verification.
- Deployment verification.
- Frontend integration testing.
- End-to-end project testing.

Each layer addresses different categories
of possible defects.

## 3. Historical Development Verification

Previously reported development results:

| Milestone | Result |
|---|---|
| C2 resource management API | 40 manual API tests passed |
| C4 collection request API | 20 essential smoke tests passed |
| C5 payment regression | 111 regression tests passed |
| Production configuration | Typecheck and build passed |
| Health endpoint | Healthy local response verified |
| Vercel preparation | Typecheck and build passed |

These are historical development results.

Subsequent backend modifications require
appropriate regression verification.

Do not interpret these results as a new
complete test run against the current
application version.

## 4. TypeScript Verification

Run:

```bash
npm run typecheck
```

This verifies TypeScript compatibility
without generating compiled output.

A successful result does not establish
database, authentication, payment, or
deployment correctness.

## 5. Production Build Verification

Run:

```bash
npm run build
```

The compiled application is generated
under dist.

If typechecking fails, correct the
source before relying on compiled files.

Existing dist files may originate from
an older successful build.

File existence alone is not proof that
the latest source compiled successfully.

## 6. Local Server Verification

Start the development server:

```bash
npm run dev
```

Default local backend origin:

http://localhost:5000

Verify:

GET /

GET /api/health

Example PowerShell commands:

```powershell
Invoke-RestMethod `
    -Uri "http://localhost:5000/"
```

```powershell
Invoke-RestMethod `
    -Uri "http://localhost:5000/api/health"
```

The health endpoint checks application
readiness and both database clients.

A successful root response does not
prove database availability.

## 7. Available npm Scripts

| Command | Purpose |
|---|---|
| npm run dev | Start development server |
| npm run build | Compile TypeScript |
| npm start | Start compiled server |
| npm run typecheck | TypeScript verification |
| npm run db:check | Execute model verification script |
| npm run db:integration | Execute database integration script |
| npm run auth:migrate | Legacy user migration |
| npm run auth:jwt-check | JWT verification |
| npm run auth:init-admin | Administrator initialization |
| npm run auth:init-operator | Operator initialization |
| npm run auth:integration | Authentication integration script |
| npm run db:auth-indexes | Authentication index inspection |
| npm run db:init-indexes | Explicit application index initialization |

Not all commands are tests.

Migration, account initialization,
and index creation modify database
state.

## 8. Database Isolation Requirements

Integration tests must not modify
production application records.

The general database isolation helper
requires:

- NODE_ENV=development.
- SSLCOMMERZ_IS_LIVE=false.
- An approved test database name.
- A test database different from DB_NAME.
- No existing Mongoose connection.

The connected database name is checked
after connection.

The helper enables collection and
index creation for the selected
test database.

## 9. Isolated Test Databases

| Purpose | Database name |
|---|---|
| General integration | EcoLoop_database_integration_test |
| Payment integration | EcoCycle_payment_integration_test |

These names match the current source.

The EcoCycle prefix in the payment
database is retained for compatibility.

Do not change these database names
without reviewing all related scripts.

The test database helper uses the
configured MongoDB connection string
with an explicit database override.

This provides logical database isolation.

It does not automatically provide a
separate MongoDB cluster or separate
credentials.

Use dedicated non-production database
credentials and infrastructure whenever
practical.

## 10. Payment Test Customer Isolation

The payment test customer helper:

- Requires development mode.
- Rejects live gateway configuration.
- Requires an active Mongoose connection.
- Requires the isolated payment database.
- Rejects the application database.
- Restricts synthetic customer identifiers.
- Creates a synthetic active customer.
- Removes only the matching test customer.
- Verifies customer cleanup.

Synthetic customer identifiers follow
the payment-integration-test prefix
used by the helper.

These test users are stored in the
isolated payment database.

Do not create payment test users in
the real authentication database.

## 11. Test Script Safety

Before running any integration script:

1. Inspect the script source.
2. Identify every database connection.
3. Identify all records created or modified.
4. Verify the intended database name.
5. Verify cleanup behavior.
6. Confirm sandbox gateway configuration.
7. Confirm development environment.
8. Confirm non-production credentials.

Do not assume every historical test
script uses the latest isolation helper.

In particular, transaction and
authentication integration scripts
require targeted isolation review.

Do not run a broad collection of
scripts without reviewing their effects.

## 12. Utility and Verification Script Inventory

The src/scripts directory contains
the following scripts.

| Script | Intended responsibility |
|---|---|
| checkAuth.ts | Authentication integration |
| checkAuthIndexes.ts | Authentication index inspection |
| checkDatabase.ts | Database integration |
| checkJwt.ts | JWT verification |
| checkModels.ts | Database model verification |
| checkPaymentDatabaseConsistency.ts | Payment consistency audit |
| checkPaymentInitiationFailures.ts | Payment initiation failure tests |
| checkPaymentValidation.ts | Payment validation checks |
| checkSSLCommerzError.ts | Gateway error handling checks |
| checkSSLCommerzHttp.ts | Gateway HTTP handling checks |
| checkSSLCommerzSandbox.ts | Sandbox gateway operations |
| checkSSLCommerzSandboxQuery.ts | Sandbox transaction queries |
| checkSSLCommerzSandboxValidation.ts | Sandbox validation operations |
| checkSSLCommerzSession.ts | Payment session checks |
| checkSSLCommerzSessionClassification.ts | Session outcome classification |
| checkSSLCommerzTransactionQuery.ts | Gateway transaction query checks |
| checkSSLCommerzValidation.ts | Gateway validation checks |
| checkTransactions.ts | Transaction verification |
| initAdmin.ts | Administrator initialization |
| initOperator.ts | Operator initialization |
| initializeDatabaseIndexes.ts | Application index initialization |
| migrateAuthUsers.ts | Legacy authentication user migration |

The inventory describes intended
responsibilities based on the available
script names and reviewed implementation.

Individual script behavior must be
reviewed before execution.

## 13. Testing Helper Inventory

The src/testing directory contains:

| File | Responsibility |
|---|---|
| authTestClient.ts | HTTP authentication test client |
| paymentTestCustomer.ts | Isolated synthetic payment customer |
| testDatabase.ts | Test database connection safeguards |
| testRunner.ts | Test execution helper |

These files support verification
without becoming public application
API endpoints.

## 14. Database Model Verification

Before running the model verification
script, confirm its isolation settings.

Available command:

```bash
npm run db:check
```

Verify:

- Required fields.
- Field types.
- Default values.
- Validation constraints.
- Enumeration values.
- Unique indexes.
- Reference fields.
- Timestamp behavior.

Actual database indexes must be
verified separately.

## 15. Database Integration Verification

Available command:

```bash
npm run db:integration
```

Run only against the approved
isolated testing database.

Verify:

- Model creation.
- Model updates.
- Reference handling.
- Query behavior.
- Transaction support.
- Cleanup behavior.
- Database consistency.

A failed test must not leave unintended
records in the application database.

## 16. Authentication Verification

Authentication test coverage:

- [ ] Customer registration.
- [ ] Email sign-in.
- [ ] Session creation.
- [ ] Session retrieval.
- [ ] JWT acquisition.
- [ ] Public verification key retrieval.
- [ ] Current user profile retrieval.
- [ ] Invalid credentials.
- [ ] Missing token.
- [ ] Invalid token.
- [ ] Expired token.
- [ ] Invalid issuer.
- [ ] Invalid audience.
- [ ] Revoked session.
- [ ] Expired session.
- [ ] Session ownership mismatch.
- [ ] Inactive account.
- [ ] Invalid user role.
- [ ] Session generation mismatch.
- [ ] Sign-out.
- [ ] Google OAuth.

Verify the isolation and account
creation behavior of checkAuth.ts
before using auth:integration.

## 17. JWT Verification Command

The JWT verification script requires
TEST_JWT.

For PowerShell, obtain the token
without placing it directly into
command history:

```powershell
$secureToken = Read-Host `
    "Enter test JWT" `
    -AsSecureString

$env:TEST_JWT = (
    [System.Net.NetworkCredential]::new(
        "",
        $secureToken
    )
).Password

try {
    npm run auth:jwt-check
}
finally {
    Remove-Item Env:TEST_JWT `
        -ErrorAction SilentlyContinue

    $secureToken.Dispose()
}
```

Use a temporary test token.

Do not share token values or commit
them to the repository.

The verification script checks JWT
signature, issuer, audience, expiration,
and custom claims.

It does not independently establish
current database session validity
or resource authorization.

## 18. Role-Based Authorization Tests

Verify customer, operator, and
administrator access separately.

Test:

- [ ] Customer-only endpoints.
- [ ] Operator-only endpoints.
- [ ] Administrator-only endpoints.
- [ ] Shared authenticated endpoints.
- [ ] Public resource endpoints.
- [ ] Missing authentication.
- [ ] Insufficient permissions.
- [ ] Cross-user resource access.
- [ ] Cross-operator assignment access.

Development-only authorization
endpoints must not be available
in production mode.

## 19. Resource Management Tests

Waste categories:

- [ ] Create valid category.
- [ ] Reject invalid category payload.
- [ ] List active categories.
- [ ] Administrator category listing.
- [ ] Search, filter, and paginate.
- [ ] Update category.
- [ ] Delete unreferenced category.
- [ ] Deactivate referenced category.

Service areas:

- [ ] Create valid area.
- [ ] Validate city and description.
- [ ] List active areas.
- [ ] Administrator area listing.
- [ ] Update area.
- [ ] Delete unreferenced area.
- [ ] Deactivate referenced area.

Recycling centers:

- [ ] Create valid center.
- [ ] Validate accepted category IDs.
- [ ] List active centers.
- [ ] Enforce operator and admin access.
- [ ] Filter by accepted category.
- [ ] Update center.
- [ ] Delete or deactivate center.
- [ ] Verify concurrent processing safeguards.

## 20. Collection Request Creation Tests

- [ ] Create valid customer request.
- [ ] Reject inactive waste category.
- [ ] Reject inactive service area.
- [ ] Reject invalid phone number.
- [ ] Normalize Bangladesh mobile number.
- [ ] Reject empty waste item array.
- [ ] Reject duplicate categories.
- [ ] Reject excessive item count.
- [ ] Reject invalid estimated weight.
- [ ] Reject excessive weight precision.
- [ ] Reject invalid image URL.
- [ ] Reject past pickup date.
- [ ] Reject booking beyond 90 days.
- [ ] Reject started same-day pickup slot.
- [ ] Verify backend-calculated pricing.
- [ ] Verify customer and resource snapshots.

## 21. Collection Request Lifecycle Tests

- [ ] Approve eligible request.
- [ ] Assign active operator.
- [ ] Reject ineligible operator.
- [ ] Reject eligible request.
- [ ] Reassign eligible operator.
- [ ] Cancel eligible customer request.
- [ ] Cancel eligible administrator request.
- [ ] Reject invalid status transition.
- [ ] Schedule assigned request.
- [ ] Record actual waste weights.
- [ ] Calculate final fee.
- [ ] Confirm final fee.
- [ ] Verify awaiting payment status.
- [ ] Verify status history.
- [ ] Verify request ownership.
- [ ] Verify operator assignment restrictions.
- [ ] Verify concurrent update protection.

## 22. Payment Regression Tests

Review the existing payment scripts
before rerunning them.

Regression coverage should include:

- [ ] Payment validation.
- [ ] Gateway HTTP failures.
- [ ] Payment session classification.
- [ ] Gateway transaction queries.
- [ ] Gateway validation responses.
- [ ] Initiation failure handling.
- [ ] Pending payment consistency.
- [ ] Duplicate attempt prevention.
- [ ] Unique transaction identifiers.
- [ ] Unique applicable gateway references.
- [ ] Verified payment consistency.
- [ ] Collection request payment consistency.
- [ ] Failure rollback behavior.
- [ ] Concurrent payment operations.

The historical 111-test result must
not be treated as a fresh regression
run after subsequent backend changes.

## 23. SSLCOMMERZ Sandbox Tests

Use only sandbox credentials.

Verify:

- [ ] Gateway initiation.
- [ ] Hosted payment redirection.
- [ ] Successful sandbox payment.
- [ ] Failed sandbox payment.
- [ ] Cancelled sandbox payment.
- [ ] Callback validation.
- [ ] Transaction verification.
- [ ] Amount mismatch rejection.
- [ ] Currency mismatch rejection.
- [ ] Transaction mismatch rejection.
- [ ] Risk outcome handling.
- [ ] Browser redirect behavior.
- [ ] IPN acknowledgement behavior.
- [ ] Repeated callbacks.
- [ ] Concurrent callbacks.
- [ ] Pending payment recovery.
- [ ] Frontend result verification.

Unresolved gateway policies must be
reviewed before live activation.

## 24. Notification Tests

- [ ] Create lifecycle notifications.
- [ ] Retrieve own notifications.
- [ ] Reject access to another user's notification.
- [ ] Filter by notification type.
- [ ] Filter by read status.
- [ ] Verify pagination.
- [ ] Retrieve unread count.
- [ ] Mark one notification as read.
- [ ] Repeat mark-as-read operation safely.
- [ ] Mark all own notifications as read.
- [ ] Preserve other users' notifications.
- [ ] Verify payment notifications.
- [ ] Verify transactional notification rollback.

## 25. Recycling Processing Tests

- [ ] Require an assigned operator.
- [ ] Require an eligible paid request.
- [ ] Reject unverified or inconsistent payment.
- [ ] Require all waste items.
- [ ] Reject duplicate item IDs.
- [ ] Reject unrelated item IDs.
- [ ] Reject invalid weight precision.
- [ ] Reject inconsistent weight totals.
- [ ] Require center for positive recyclable weight.
- [ ] Reject center for zero recyclable weight.
- [ ] Reject inactive center.
- [ ] Reject unsupported center category.
- [ ] Verify recycling snapshots.
- [ ] Verify PROCESSED processing status.
- [ ] Preserve PAID request status.
- [ ] Verify transaction rollback.
- [ ] Verify concurrent processing protection.
- [ ] Verify concurrent center deletion protection.

## 26. Request Completion Tests

- [ ] Require assigned operator.
- [ ] Require paid collection request.
- [ ] Require successful recycling processing.
- [ ] Reject incomplete recycling information.
- [ ] Reject inconsistent stored weights.
- [ ] Record completion timestamp.
- [ ] Update request status to COMPLETED.
- [ ] Verify completion status history.
- [ ] Verify completion notification.
- [ ] Reject repeated invalid completion.
- [ ] Verify transaction rollback.

## 27. Dashboard Tests

Administrator:

- [ ] Total user counts.
- [ ] User role breakdown.
- [ ] Account status breakdown.
- [ ] Request status breakdown.
- [ ] Verified payment aggregation.
- [ ] Resource active and inactive counts.
- [ ] Environmental statistics.
- [ ] Recent request limits.

Operator:

- [ ] Assigned request statistics.
- [ ] Assigned request scope.
- [ ] Pending pickup statistics.
- [ ] Recycling statistics.
- [ ] Completion statistics.
- [ ] Unread notification count.

Customer:

- [ ] Personal request statistics.
- [ ] Personal payment totals.
- [ ] Personal environmental statistics.
- [ ] Recent personal requests.
- [ ] Unread notification count.

Shared:

- [ ] Reject invalid recentLimit.
- [ ] Verify empty database results.
- [ ] Verify aggregate consistency.
- [ ] Prevent cross-user information exposure.

## 28. Administrator User Management Tests

- [ ] Retrieve administrator user list.
- [ ] Search and filter users.
- [ ] Verify pagination.
- [ ] Retrieve user details.
- [ ] Reject non-admin requests.
- [ ] Create valid operator.
- [ ] Reject duplicate operator email.
- [ ] Reject insufficient password length.
- [ ] Prevent arbitrary role assignment.
- [ ] List active operators.
- [ ] Deactivate eligible customer.
- [ ] Deactivate eligible operator.
- [ ] Reject deactivation with outstanding work.
- [ ] Protect administrator accounts.
- [ ] Verify session revocation.
- [ ] Verify session generation changes.
- [ ] Verify account reactivation.
- [ ] Verify concurrent assignment protection.
- [ ] Verify concurrent payment protection.

## 29. Database Index Verification

Review the actual database indexes
rather than only model declarations.

Required verification includes:

- [ ] Collection request uniqueness.
- [ ] Payment transaction uniqueness.
- [ ] Partial unique payment constraints.
- [ ] Gateway reference uniqueness.
- [ ] Notification lookup indexes.
- [ ] Resource lookup indexes.
- [ ] Dashboard query indexes.
- [ ] Authentication email uniqueness.
- [ ] Session token uniqueness.
- [ ] Authentication relationship indexes.

Authentication index inspection:

```bash
npm run db:auth-indexes
```

Application index initialization is
a separate controlled maintenance
operation.

See DEPLOYMENT.md.

## 30. Security and Request Protection Tests

- [ ] Invalid request payloads.
- [ ] Oversized JSON requests.
- [ ] Oversized callback requests.
- [ ] Unsupported callback content type.
- [ ] Malformed callback payloads.
- [ ] Nested callback payload rejection.
- [ ] Authentication rate limits.
- [ ] General API rate limits.
- [ ] Payment-specific rate limits.
- [ ] Callback rate limits.
- [ ] Sanitized application errors.
- [ ] Sensitive information protection.
- [ ] Trusted origin enforcement.
- [ ] Unauthorized resource access.
- [ ] Private response caching behavior.
- [ ] Disabled direct administrator plugin routes.

## 31. Vercel Deployment Tests

- [ ] Correct framework detection.
- [ ] Correct Express entry point.
- [ ] Correct Node.js runtime.
- [ ] Production environment validation.
- [ ] Cold-start database initialization.
- [ ] Concurrent initialization.
- [ ] Connection reuse.
- [ ] Database connection recovery.
- [ ] Health endpoint behavior.
- [ ] Authentication database availability.
- [ ] Function execution limits.
- [ ] Proxy client IP identification.
- [ ] Rate limiting across instances.
- [ ] HTTPS cookie configuration.
- [ ] Browser authentication compatibility.
- [ ] OAuth production callback.
- [ ] Payment gateway callback accessibility.

## 32. Frontend Integration Tests

- [ ] Public resource browsing.
- [ ] Customer registration.
- [ ] Customer sign-in.
- [ ] Google sign-in.
- [ ] Authentication initialization.
- [ ] Protected route handling.
- [ ] Role-based navigation.
- [ ] JWT refresh and expiration handling.
- [ ] Session revocation handling.
- [ ] Logout.
- [ ] Request forms and validation.
- [ ] Administrator resource management.
- [ ] Operator assignment workflow.
- [ ] Actual collection workflow.
- [ ] Payment initiation.
- [ ] Payment result page.
- [ ] Recycling processing.
- [ ] Request completion.
- [ ] Notifications.
- [ ] Dashboard statistics.
- [ ] Pagination.
- [ ] Error handling.
- [ ] Loading states.
- [ ] Empty states.
- [ ] Responsive user interface.

## 33. End-to-End Project Scenario

A representative end-to-end workflow:

1. Customer registers or signs in.
2. Customer selects active waste categories.
3. Customer submits a collection request.
4. Administrator reviews the request.
5. Administrator assigns an active operator.
6. Operator schedules pickup.
7. Operator records actual waste weights.
8. Operator confirms the final fee.
9. Customer initiates a sandbox payment.
10. Gateway returns the payment outcome.
11. Backend verifies the payment.
12. Operator processes recycling.
13. Operator completes the request.
14. Customer reviews completed history.
15. All relevant notifications and
    dashboard statistics are verified.

Include failure and unauthorized-access
scenarios rather than testing only
successful operations.

## 34. Test Evidence

Record meaningful verification results,
including:

- Test date.
- Source commit.
- Environment.
- Test database.
- Test scenario.
- Expected result.
- Actual result.
- Pass or fail status.
- Relevant sanitized error information.

Do not include:

- Passwords.
- JWT access tokens.
- Session cookies.
- MongoDB connection strings.
- Gateway credentials.
- Sensitive customer information.

## 35. Release Acceptance Criteria

Before final project release:

- [ ] Original project requirements verified.
- [ ] TypeScript checks passed.
- [ ] Production build passed.
- [ ] Database isolation verified.
- [ ] Database indexes verified.
- [ ] Authentication integration verified.
- [ ] Resource management verified.
- [ ] Collection lifecycle verified.
- [ ] Payment regression checks passed.
- [ ] Sandbox payment integration verified.
- [ ] Notification integration verified.
- [ ] Recycling and completion verified.
- [ ] Dashboard aggregation verified.
- [ ] User management verified.
- [ ] Production deployment verified.
- [ ] Frontend integration verified.
- [ ] End-to-end scenario verified.
- [ ] No unresolved release-blocking defects.

## 36. Current Testing Status

Backend development has included
successful compilation, selected manual
API verification, payment regression
checks, and production configuration
review.

Comprehensive runtime verification has
been deferred until the later project
testing stage.

The checklists in this document
represent outstanding verification
requirements unless separate evidence
establishes that a test has passed
against the current implementation.

No unchecked item should be considered
completed solely because its associated
feature has been implemented.