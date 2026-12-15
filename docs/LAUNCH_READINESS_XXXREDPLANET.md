# RED PLANET Launch Readiness — xxxredplanet.com

Last updated: 2026-12-15

## Release intent

- Canonical public website: https://www.xxxredplanet.com
- Apex domain: https://xxxredplanet.com (redirects to the www host)
- Domain registrar/DNS provider: Squarespace DNS
- Vercel project: redplanet-preview
- Production Supabase project: red-planet-production (zvrlblrjrjklypxwjkyf)
- Development Supabase project: red-planet-development (jizyoxviuaegmihezaih)
- Trading bot: excluded from this website release. Broker execution must remain disabled.

## Work completed for this preparation branch

- Updated the root metadata base, author URL and Open Graph URL to the canonical www.xxxredplanet.com host.
- Updated AI Teacher, Flutterwave, PayPal and music-generation Edge Function CORS defaults to the apex and www xxxredplanet.com origins. The deployed Edge Functions are not changed until this branch is released.
- Fixed the server-side Supabase REST helper so successful empty PostgREST responses (including Prefer: return=minimal) do not cause JSON parse errors. Invalid non-empty JSON now produces a bounded diagnostic.
- Updated the Jobicy ingestion client user-agent to identify the canonical website.
- Updated Vercel production NEXT_PUBLIC_SITE_URL to https://www.xxxredplanet.com. This affects future deployments only; it does not deploy code or change domain routing.
- Applied and verified the production AI tiered quota migration. The quota function now enforces Free 3/minute and 10/day, Basic 10/minute and 100/day, Pro 20/minute and 500/day. Only active, unexpired memberships with recognized plan codes receive paid limits. EXECUTE is denied to PUBLIC, anon and authenticated, and granted to service_role.

## Launch blockers that require account-owner setup or end-to-end verification

### Vercel and domain
- [ ] Run the final preview build and smoke tests against the release candidate.
- [ ] Confirm www.xxxredplanet.com is assigned to the final production deployment, not merely a branch preview.
- [ ] Confirm apex-to-www redirect and HTTPS after the final deployment.
- [ ] Confirm production Supabase URL and publishable key point to zvrlblrjrjklypxwjkyf.
- [ ] **Confirmed blocker:** both Vercel Production variables `SUPABASE_SECRET_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are currently empty. Add one valid production secret/service-role key as a Sensitive Production-only variable before release. Never paste it into chat or expose it to browser code.
- [ ] Verify the production Supabase secret/service credential is populated and works in a server-side integration test. Never expose it to browser code or source control.
- [ ] Confirm CRON_SECRET is configured and test the scheduled job route through an authorized, non-destructive invocation.

### Supabase Auth and staff email
- [ ] Set Auth Site URL to https://www.xxxredplanet.com.
- [ ] Add https://www.xxxredplanet.com/** and https://xxxredplanet.com/** plus required callback paths to allowed redirect URLs; retain only redirects that the app actually uses.
- [ ] Configure a production email provider/SMTP sender.
- [ ] Provision and verify staff@xxxredplanet.com (the domain alone does not create this mailbox).
- [ ] Configure MX, SPF, DKIM and DMARC at Squarespace DNS and verify delivery, recovery and confirmation messages.
- [ ] Verify registration, email confirmation, login, logout, password reset and session recovery using a real authorized test account.
- [ ] Verify the designated production administrator and role-based access without granting roles to unverified accounts.

### Application smoke tests
- [ ] Home page, navigation, mobile layout and metadata.
- [ ] Account registration, login, recovery and session persistence.
- [ ] AI workspace and AI Teacher with a normal team account and administrator account.
- [ ] Confirm Free, Basic and Pro entitlement handling against verified membership records.
- [ ] Music catalogue, artist submission, private upload, reviewer approval and public playback using an authorized test asset.
- [ ] TV/newsroom published-content flows and private media permissions.
- [ ] Jobs listing, filtering, ingestion and application flows. Confirm ingestion failures are recorded clearly and do not break the site.
- [ ] Business inquiry submission, assignment and admin review.
- [ ] Admin routes, access denial for non-admin users, and audit logging.
- [ ] Run the full CI suite, production build, TypeScript and lint checks; review any warnings that affect runtime or access control.

### Payments and business settlement
- [ ] Choose the payment provider(s) to use at launch.
- [ ] Complete provider merchant/KYB verification under the RED PLANET business identity.
- [ ] Add and verify the RED PLANET business bank settlement account directly inside the merchant provider. Do not send bank credentials or provider secrets in chat.
- [ ] Configure provider sandbox credentials and webhook endpoints in Supabase Edge Function secrets.
- [ ] Set ALLOWED_ORIGIN and RP_SITE_URL to https://www.xxxredplanet.com in the relevant Edge Function secrets.
- [ ] Run sandbox tests for successful payment, failed payment, duplicate webhook, invalid signature, amount/currency mismatch, refund and settlement reconciliation.
- [ ] Verify that memberships are activated only after provider-side transaction verification.
- [ ] Keep the live checkout master switch disabled until all sandbox tests and bank settlement checks pass.
- [ ] Enable live payments only after explicit owner approval.

### Release control
- [ ] Confirm the final commit and CI status.
- [ ] Verify preview behavior against the production Supabase schema without using production customer data for destructive tests.
- [ ] Take/verify a recoverable production backup before any further schema changes.
- [ ] Stage the final production deployment without assigning the custom domain; test the staged production build.
- [ ] Promote and assign www.xxxredplanet.com only after the owner gives the launch instruction.
- [ ] Monitor runtime errors, auth, payment webhooks, database health and scheduled jobs after launch.

## Explicitly excluded
- No DNS record edits or domain-routing changes in this preparation.
- No production deployment or promotion.
- No live payment activation or real charges.
- No trading bot deployment, broker connection or trade execution.

## Current status
Preparation work is in a dedicated Git branch and requires CI/preview verification. Production quota migration is applied and verified. The website is not yet launch-ready until the outstanding owner-controlled email, bank/merchant, credentials and end-to-end checks are complete.
