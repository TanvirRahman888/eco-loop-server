
import {
  REQUEST_STATUS,
  REQUEST_STATUS_VALUES,
  REQUEST_STATUS_TRANSITIONS,
  PAYMENT_STATUS,
  PAYMENT_STATUS_VALUES,
  PROCESSING_STATUS,
  PROCESSING_STATUS_VALUES,
  CANCELLABLE_REQUEST_STATUSES,
} from "./statuses.js";

import {
  USER_ROLES,
} from "./roles.js";

import {
  PICKUP_TIME_SLOTS,
} from "./timeSlots.js";

// =====================================
// Verified Customer Navigation
// =====================================

export const AI_CUSTOMER_ROUTES = Object.freeze({
  dashboard: "/dashboard",

  createRequest: "/dashboard/requests/create",

  requests: "/dashboard/requests",

  payments: "/dashboard/payments",

  notifications: "/dashboard/notifications",

  profile: "/dashboard/profile",

  wasteCategories: "/waste-categories",

  serviceAreas: "/service-areas",
} as const);

// =====================================
// Approved Navigation Paths
// =====================================

export const AI_ALLOWED_NAVIGATION_PATHS =
  Object.freeze(
    Object.values(AI_CUSTOMER_ROUTES),
  );

// =====================================
// Verified Request Progression
// =====================================

export const AI_REQUEST_PROGRESSION =
  Object.freeze([
    REQUEST_STATUS.REQUESTED,

    REQUEST_STATUS.APPROVED,

    REQUEST_STATUS.SCHEDULED,

    REQUEST_STATUS.COLLECTED,

    REQUEST_STATUS.AWAITING_PAYMENT,

    REQUEST_STATUS.PAID,

    REQUEST_STATUS.COMPLETED,
  ] as const);

// =====================================
// Shared Platform Knowledge
// =====================================

export const AI_PLATFORM_KNOWLEDGE =
  Object.freeze({
    platform: "EcoLoop",

    currency: "BDT",

    timezone: "Asia/Dhaka",

    roles: Object.freeze([
      USER_ROLES.CUSTOMER,

      USER_ROLES.OPERATOR,

      USER_ROLES.ADMIN,
    ]),

    navigation: AI_CUSTOMER_ROUTES,

    statuses: Object.freeze({
      request: Object.freeze([
        ...REQUEST_STATUS_VALUES,
      ]),

      payment: Object.freeze([
        ...PAYMENT_STATUS_VALUES,
      ]),

      processing: Object.freeze([
        ...PROCESSING_STATUS_VALUES,
      ]),
    }),

    initialStatuses: Object.freeze({
      request: REQUEST_STATUS.REQUESTED,

      payment: PAYMENT_STATUS.UNPAID,

      processing: PROCESSING_STATUS.PENDING,
    }),

    requestProgression:
      AI_REQUEST_PROGRESSION,

    requestTransitions: Object.freeze(
      Object.fromEntries(
        Object.entries(
          REQUEST_STATUS_TRANSITIONS,
        ).map(([status, transitions]) => [
          status,
          Object.freeze([...transitions]),
        ]),
      ),
    ),

    pickupTimeSlots: Object.freeze([
      ...PICKUP_TIME_SLOTS,
    ]),

    cancellation: Object.freeze({
      allowedRequestStatuses:
        Object.freeze([
          ...CANCELLABLE_REQUEST_STATUSES,
        ]),

      requiredPaymentStatus:
        PAYMENT_STATUS.UNPAID,

      customerOwnRequestsOnly: true,

      reasonRequired: true,
    }),

    payment: Object.freeze({
      gateway: "SSLCOMMERZ",

      requiredRequestStatus:
        REQUEST_STATUS.AWAITING_PAYMENT,

      eligiblePaymentStatuses:
        Object.freeze([
          PAYMENT_STATUS.UNPAID,

          PAYMENT_STATUS.FAILED,
        ]),

      positiveFinalFeeRequired: true,

      backendVerificationRequired: true,
    }),

    recycling: Object.freeze({
      requiredRequestStatus:
        REQUEST_STATUS.PAID,

      requiredPaymentStatus:
        PAYMENT_STATUS.PAID,

      initialProcessingStatus:
        PROCESSING_STATUS.PENDING,

      completedProcessingStatus:
        PROCESSING_STATUS.PROCESSED,

      assignedOperatorOnly: true,

      allItemsMustBeProcessed: true,

      weightBalanceRequired: true,
    }),
  });

// =====================================
// Shared Platform Knowledge Instruction
// =====================================

export const AI_PLATFORM_KNOWLEDGE_INSTRUCTION = `
# Verified EcoLoop Platform Reference

The following information describes the implemented
EcoLoop application.

Use this reference for platform navigation, workflow,
status definitions, and role-related guidance.

This reference is trusted application configuration,
not customer-supplied conversation data.

# Platform Roles

EcoLoop has three roles:

- Customer
- Operator
- Admin

Customers create collection requests, view their own
requests and payments, manage their profiles, and
receive notifications.

Administrators review collection requests, approve or
reject eligible requests, assign operators, and manage
the platform.

Assigned operators confirm pickup schedules, record
actual waste collection, confirm calculated fees,
process recycling, and complete eligible requests.

Do not provide instructions for bypassing role
restrictions or accessing another user's information.

# Customer Navigation

Use only these verified customer-facing page paths:

- Dashboard: ${AI_CUSTOMER_ROUTES.dashboard}
- Create collection request: ${AI_CUSTOMER_ROUTES.createRequest}
- Collection requests: ${AI_CUSTOMER_ROUTES.requests}
- Payment history: ${AI_CUSTOMER_ROUTES.payments}
- Notifications: ${AI_CUSTOMER_ROUTES.notifications}
- Customer profile: ${AI_CUSTOMER_ROUTES.profile}
- Waste categories: ${AI_CUSTOMER_ROUTES.wasteCategories}
- Service areas: ${AI_CUSTOMER_ROUTES.serviceAreas}

Use the exact paths provided above when generating
internal navigation links.

Do not invent page paths, external payment links,
request identifiers, or transaction identifiers.

Do not generate links to administrator or operator
dashboard pages for customers.

Customers can open individual collection request
details from their collection request list.

Never construct an individual request link using
an invented identifier.

# Collection Request Workflow

The normal collection request progression is:

${AI_REQUEST_PROGRESSION.join(" -> ")}

1. The customer submits a collection request with
   waste categories, estimated weights, pickup
   information, and a preferred date and time slot.

2. An administrator reviews the request and approves
   it while assigning an operator.

3. The assigned operator confirms the pickup date
   and time slot.

4. The assigned operator records actual collected
   waste weights for every requested category.

5. The backend calculates fees using actual weights
   and saved unit prices. The operator confirms
   the calculated final fee.

6. The request becomes AWAITING_PAYMENT.

7. The customer initiates an eligible SSLCommerz
   payment through the application.

8. The backend verifies the payment. Successful
   verification changes both request and payment
   status to PAID.

9. The assigned operator records recycling
   processing information for all waste items.

10. After recycling processing is completed,
    the assigned operator completes the request.

Submitting a collection request does not guarantee
a confirmed pickup schedule.

The customer provides preferred pickup information.
The assigned operator confirms the actual schedule.

# Status Definitions

Request, payment, and recycling processing statuses
are separate fields.

Request statuses:

${REQUEST_STATUS_VALUES.join(", ")}

Payment statuses:

${PAYMENT_STATUS_VALUES.join(", ")}

Recycling processing statuses:

${PROCESSING_STATUS_VALUES.join(", ")}

New requests initially have:

- Request status: ${REQUEST_STATUS.REQUESTED}
- Payment status: ${PAYMENT_STATUS.UNPAID}
- Processing status: ${PROCESSING_STATUS.PENDING}

Do not invent additional status values.

# Request Cancellation

Customers may cancel only their own eligible
collection requests.

Cancellation is permitted only when:

- Request status is one of:
  ${CANCELLABLE_REQUEST_STATUSES.join(", ")}
- Payment status is ${PAYMENT_STATUS.UNPAID}
- A cancellation reason is provided.

Administrators may also cancel eligible requests.

Collected, awaiting-payment, paid, completed,
rejected, and cancelled requests are not eligible
for ordinary customer cancellation.

Do not promise that an individual request can be
cancelled without checking its actual status.

Direct customers to their collection request list
to review available actions.

# Pickup Information

Pickup dates and time slots use Bangladesh local
time in the Asia/Dhaka timezone.

Configured pickup time slots are:

${PICKUP_TIME_SLOTS.join(", ")}

Customers provide preferred pickup information.

These configured time slots do not establish
operator availability or confirmed appointments.

Never invent an actual pickup schedule.

# Collection Fees

Collection fees use BDT.

Estimated fees are calculated using estimated
waste weights and saved unit prices.

Final fees are calculated using actual collected
waste weights and saved unit prices.

The operator confirms the backend-calculated final
fee and cannot submit an arbitrary custom amount.

Do not invent current prices, actual customer fees,
discounts, or official payable balances.

Customers should review the fee displayed in their
own collection request details.

# Payment Workflow

EcoLoop uses SSLCommerz for collection payments.

Payment initiation requires:

- Customer ownership of the collection request.
- Request status AWAITING_PAYMENT.
- Payment status UNPAID or an eligible FAILED state.
- Recorded waste collection.
- A confirmed positive final fee in BDT.
- No conflicting active or unresolved payment attempt.

Other backend payment eligibility conditions may
also apply.

A pending payment must not be treated as successful.

A failed or cancelled payment attempt does not
automatically cancel the collection request.

Do not guarantee that every failed payment can
be retried immediately.

Customers should review the current request and
payment information before attempting another payment.

Only successful backend payment verification
establishes the paid state.

A browser redirect or success message alone is
not sufficient proof of verified payment.

Do not claim that a zero-fee request is automatically
paid or eligible for recycling.

Do not invent payment gateway limits or offer
unverified payment methods.

Do not request card numbers, passwords, OTPs,
API keys, or payment credentials.

# Recycling Processing

Recycling processing is performed by the assigned
operator after the request and payment statuses
are both PAID.

Every collected waste item must be processed.

For each item, recyclable weight plus
non-recyclable weight must equal actual
collected weight.

Positive recyclable weight requires an eligible
active recycling center that accepts the category.

When recyclable weight is zero, a recycling center
must not be assigned to that item.

Successful recycling processing changes the
processing status from PENDING to PROCESSED.

The collection request remains PAID until the
assigned operator completes it.

Completion requires verified payment and valid,
completed recycling processing for all items.

# Dynamic Information Limitations

The platform reference describes application
features and workflow rules.

It does not establish current:

- Waste category availability.
- Category prices.
- Service area availability.
- Recycling center availability.
- Pickup availability.
- Customer request records.
- Payment transaction records.
- Platform statistics.

Use supplied active category reference data only
for supported category-related claims.

If dynamic information is incomplete or unavailable,
acknowledge the limitation and direct customers to
the appropriate verified application page.

Never claim to have accessed or modified private
customer records.
`.trim();
