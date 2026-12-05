# Membership entitlement engine — implementation notes

## Current server-side source of truth

Membership tier is resolved from `public.memberships`, not from browser state, user metadata, query parameters, or a client-supplied plan. The resolver recognises a Pro plan only when:

- the row belongs to the authenticated user;
- `status = active`;
- `current_period_end` is later than the current server time; and
- `plan_code` starts with `pro` (for example `pro_monthly` or `pro_annual`).

Missing, expired, pending, past-due, cancelled, unknown, or unverified membership resolves to Free. If the membership database cannot be reached, the API fails closed with HTTP 503 rather than granting Pro.

## API

`GET /api/account/entitlements` requires a valid signed-in session and returns the verified tier plus the matching active membership metadata. Responses are private and not cacheable.

## AI cost protection

Before Anthropic or Gemini is called, `POST /api/chat` calls the existing service-role-only `rp_ai_consume_quota` RPC. Reference/offline mode does not call an external model and does not consume this model quota. Quota storage failures block model calls.

The existing RPC currently enforces 12 requests per minute and 150 per day per user for all tiers. This PR enforces that existing global limit; it does not pretend that Free and Pro already have different allowances.

## Remaining work before launch

- Define and approve exact Free/Pro feature matrix, model quotas, attachment limits and paid service access.
- Enforce those entitlements in every corresponding server API, not only in UI components.
- Confirm payment webhook state transitions and test activation, expiry, refund, duplicate webhook and cancellation cases.
- Decide whether plans are manually renewed fixed terms or true auto-renewing subscriptions. Existing checkout is one-time order/capture, not verified automatic renewal.
- Run registration → session persistence → checkout → verified webhook → active membership → feature access tests in sandbox.
