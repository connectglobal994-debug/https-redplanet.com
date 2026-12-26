# Red Planet — workspace engagement and verified administration
Date: 2026-12-26. Development/preview only; production remains unchanged.

## Implemented
- Chat-first AI workspace with left-hand navigation, new chat, searchable saved chats, device/account-scoped pins, account and billing, existing research projects, career/math/Academy prompts, explicit model choice and existing voice/file upload flow. User messages left, responses right. Knowledge retrieval remains honestly labeled as excerpts rather than fabricated intelligence. No live web, people search or phone calling has been enabled.
- Demo trading risk desk with hypothetical cash risk calculations and the existing authenticated demo preference API. No live orders, bot activation or broker connectivity changes.
- Growth provider cards link to the actual connection registry, and multi-account planner builds a user-reviewed service quote request. No new provider authorization, live messaging or price invented.
- Academy interactive practice lessons and RLS-protected progress API; existing approved resources are surfaced by course. No certification, automatic model retraining or survey backend.
- Dedicated KPI desk: administrators can assign goals and update actuals, members can read their own records. All writes use authenticated user JWT and RLS; administrator role required. Main admin alias redirects to Control Center. Legacy People & Team OS links lead to the desk.
- Control Center links to hiring, payments, trading, TV and other operational routes; added health checks for Academy, KPI, trading and n8n. Automation refresh resolves session before requesting protected resources. No workflow activation.
- TV channel search and current programme panel replace disconnected chat; career application filters; membership account/billing links and explicit consent for mailing list signup.

## Development database read-only audit
Existing columns/row-level policies match the new Academy and KPI APIs. Development counts: 9 workflow definitions, 0 enabled; 0 KPI records; 5 training progress records; 9 published training resources. These are not production metrics. No user records or external provider writes were made.

## Verification
141 tests passed (including new risk, academy, access-scope and navigation checks); typecheck/lint/build passed. Local route and authorization smoke checks recorded separately in the engineering session. No live signed-in submissions, email delivery, private object upload/playback, real model calls, external workflows, live TV provider streams or payment transactions were made. Browser acceptance still required. Stripe sandbox gate remains disabled; pending provider verification.
