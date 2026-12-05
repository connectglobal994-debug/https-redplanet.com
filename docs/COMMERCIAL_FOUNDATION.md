# RED PLANET Commercial Foundation

**Decision:** Free + Pro membership, USD catalogue pricing, Kenya-first payment methods, and administrator-managed provider configuration.

**Status:** Architecture and implementation specification. Payment credentials, provider sandbox accounts, live payment processing, and production database changes are intentionally not configured by this document.

## 1. Commercial decisions

- One RED PLANET identity and member account across the platform.
- Free membership is the default and remains useful without payment.
- Pro is an optional paid upgrade.
- USD is the canonical catalogue, plan, invoice, and reporting currency.
- Initial payment-method priority: M-Pesa, Airtel Money where supported, and local debit/credit cards through an approved Kenyan payment provider.
- Provider credentials and sandbox/live settings are entered by an authorized administrator later.
- Do not hard-code a payment provider or credentials into browser code.
- Job seekers may browse and apply for eligible jobs on Free. Pro must not be a prerequisite for ordinary job applications.
- Free listeners may discover and listen to publicly available music. Artist distribution, premium promotion, and other clearly defined creator services may be paid.
- A paid music submission does not guarantee publication; administrator review, rights checks, and moderation remain mandatory.

## 2. Pro pricing recommendation

Use a simple launch offer, editable by an administrator:

| Plan | Proposed price | Billing | Notes |
| --- | ---: | --- | --- |
| Free | $0 | No charge | Core discovery and member access |
| Pro Monthly | $9.99 USD | Monthly | Most flexible option; cancel before the next renewal |
| Pro Annual | $99.00 USD | Yearly | Discounted effective monthly price; equivalent to about $8.25/month |

These are proposed launch prices for testing willingness to pay, not approved final prices or a claim about market demand. Store all prices as integer minor units (for example, 999 USD cents), never floating-point amounts. The administrator must be able to change prices, trial settings, billing intervals, and included allowances without a code deployment.

**Recommendation:** Monthly is the most flexible choice for members because it requires a smaller commitment. Annual is the better-value option for members who already know they will use RED PLANET throughout the year.

## 3. USD pricing with local payment methods

USD is the canonical product and reporting currency. A Kenyan payment provider may require a local transaction to be presented or charged in KES, depending on its merchant account, supported currencies, settlement arrangement, and current product capabilities.

Implementation requirements:

1. Store the plan price and invoice amount in USD.
2. Before checkout, obtain a current provider-supported exchange quote if the provider requires KES.
3. Show the customer the final payable amount and currency before they approve payment.
4. Save the USD amount, charged amount, charged currency, exchange rate, quote timestamp, provider fee (when known), and settlement details separately.
5. Never silently treat KES as USD or use a hard-coded exchange rate.
6. Reconcile provider settlement and FX differences in the finance dashboard.
7. Do not activate Pro until a server-side verified payment event confirms the correct order and amount.

The payment adapter must support provider capabilities rather than assume that every local method can charge and settle USD directly. Confirm USD charging and settlement availability during merchant onboarding.

## 4. Payment provider configuration — deliberately unconfigured

Create an administrator-only Payment Methods area with these provider slots:

- M-Pesa / Safaricom Daraja
- Kenyan payment service provider (selected and approved by RED PLANET)
- Airtel Money, if supported by the selected provider
- Local debit and credit cards, if supported by the selected provider

Each provider configuration should include:

- Display name and enabled/disabled state
- Environment: not configured, sandbox, or live
- Merchant/account identifier
- Public/client identifier, if applicable
- Secret/API key stored only in server-side secret storage
- Webhook URL and verification/signature secret
- Supported currencies and payment methods
- Last connection test and last successful webhook
- Configuration owner and audit history

**Initial state:** Not configured. No real keys, account IDs, webhook secrets, sandbox credentials, or live credentials are included. An administrator will add them manually later. Do not create a fake successful payment path.

Suggested server-side environment variable names (names only; values intentionally absent):

- `PAYMENTS_DEFAULT_CURRENCY=USD`
- `PAYMENTS_ENVIRONMENT=unconfigured`
- `PAYMENTS_PROVIDER=`
- `PAYMENTS_PUBLIC_KEY=`
- `PAYMENTS_SECRET_KEY=`
- `PAYMENTS_MERCHANT_ID=`
- `PAYMENTS_WEBHOOK_SECRET=`
- `PAYMENTS_WEBHOOK_URL=`
- `PAYMENTS_RETURN_URL=`
- `PAYMENTS_CANCEL_URL=`

Provider-specific variables should be added only after the provider is selected and its official integration requirements are reviewed. Never expose secret values to NEXT_PUBLIC variables, client JavaScript, logs, Git, or support screenshots.

## 5. Payment architecture

Use a provider-neutral payment service:

1. Authenticated member selects a plan or one-time service.
2. Server reads the active price from the commercial catalogue; it does not trust an amount supplied by the browser.
3. Server creates an order with a unique, idempotent reference.
4. Payment adapter creates a checkout/payment request with the configured provider.
5. Customer authorizes the payment using the provider's approved flow.
6. Provider webhook is authenticated and verified server-side. Where supported, confirm status directly with the provider API as well.
7. A database transaction records the payment event and changes the order state exactly once.
8. Entitlements are activated only after verified payment.
9. A receipt and member billing-history entry are created.
10. Refunds, disputes, reversals, expiries, and renewals update the ledger and entitlements through auditable state transitions.

Returning to a success URL is not proof of payment. Webhook retries must be safe. Duplicate events must not create duplicate subscriptions or credits.

## 6. Core data model proposal

Reconcile this proposal with the existing Supabase schema before creating migrations. Do not blindly apply duplicate tables or destructive migrations.

- `rp_subscription_plans`: plan code, display name, currency, amount_minor, interval, status, version.
- `rp_memberships`: member, current plan, status, effective dates.
- `rp_subscriptions`: provider reference, renewal mode, start/end dates, cancellation state.
- `rp_commercial_products`: paid service catalogue and product configuration.
- `rp_entitlements`: member/product permissions, limits, and validity period.
- `rp_payment_orders`: order reference, member, USD amount, payable amount/currency, status.
- `rp_payments`: provider transaction reference, verified amount/currency, fees and timestamps.
- `rp_payment_events`: immutable webhook/event log with deduplication key and verification result.
- `rp_invoices`: invoice and receipt references, line items, tax and currency details.
- `rp_refunds`: refund request, provider reference, amount, status and approver.
- `rp_financial_ledger`: auditable debit/credit entries and settlement reconciliation.
- `rp_usage_records`: metered AI, storage, studio and other usage.

Use integer minor units for monetary values. Add foreign keys, unique provider transaction constraints, indexes, RLS policies, and service-role-only write paths where appropriate. Members may read only their own billing records. Only authorized finance administrators may access platform-wide financial data.

## 7. Free and Pro entitlements

### Free
- Account, profile, and member dashboard.
- Public music discovery and eligible listening.
- Public job catalogue and eligible job applications.
- Community browsing and permitted sharing.
- Basic AI Teacher and Academy access within published free limits.
- Basic AI workspace and limited saved work.
- Basic business and collaboration discovery.

### Pro
- Higher AI usage limits and expanded workspace allowances.
- More saved projects, chats, and knowledge-library capacity.
- Expanded document and media-processing allowances.
- Premium AI Studio capabilities where configured.
- Expanded creator tools and eligible music submission benefits.
- Additional storage and productivity allowances.
- Priority support where the service is staffed.

Pro limits must be explicit, measurable, and enforced server-side. Do not advertise capabilities that are not implemented. Do not sell unlimited AI usage unless cost and abuse controls support it.

### Separate paid products
Some products may be purchased separately from Pro: artist distribution/submission packages, promoted music, AI credits, premium courses, employer job listings, recruitment packages, business promotion, and studio services. Each must have a clear price, refund/cancellation terms, and entitlement definition.

## 8. Platform feature catalogue

The unified member shell should link to these service areas and show access status consistently:

- Music: catalogue, player, artist uploads, artwork gallery, submissions, moderation status, rights metadata, publishing, analytics.
- Jobs: categorized catalogue, company profiles, search/filters, saved jobs, candidate CV/profile, application form, application tracking, employer dashboard, applicant review.
- Community: member profiles, profile photos, image galleries, posts, sharing, privacy controls, reporting and moderation.
- AI workspace: new chats, history, schedules, tasks, projects, library, file uploads, document/PDF/CV analysis, image understanding, audio/video processing where supported, approved integrations/plugins.
- AI Academy: Teacher, Deputy Instructor, approved knowledge materials, retrieval, courses, assessments, learning progress.
- AI Studio: chat/conversation, image and media tools, saved creations, usage meter, safety and moderation.
- Business: business profiles, partnerships, brand directory, advertising and sponsorship enquiries, service catalogue.
- Trading: isolated customer-account onboarding and bot-management environment; not part of the payment processor and not a browser-hosted Python execution environment.

Feature visibility must not be confused with feature readiness. Use explicit states: Available, Pro, Coming soon, or Requires administrator approval.

## 9. Authentication, storage, and security dependencies

- One Supabase Auth session across protected routes.
- Preserve the requested destination through sign-in and email confirmation using a validated allowlisted return path.
- Configure persistent session refresh safely; never store passwords in local storage.
- Resend confirmation and sign-in email using Supabase's configured limits and provider settings; show clear retry/cooldown messages.
- Enforce roles and entitlements on server APIs, not only in the UI.
- Store private CVs, audio masters, and private member files in private buckets with signed access.
- Store public approved artwork/media separately with moderation and rights checks.
- Validate file type, size, ownership, malware scanning strategy, and upload completion.
- Use rate limits, audit logs, backups, monitoring, and least-privilege service credentials.

## 10. Delivery sequence and acceptance tests

### Milestone 1 — foundation
- Inventory existing repository structure, routes, database migrations, and deployed application.
- Confirm the active production frontend and backend; avoid editing an obsolete static-site surface.
- Reconcile existing auth and storage implementations.
- Create a commercial configuration UI with payment methods disabled/unconfigured.
- Add USD plan catalogue and server-side entitlement model.

Acceptance: a Free member can navigate all allowed routes with one session; a Pro plan can be previewed in USD but cannot be purchased while payment providers are unconfigured.

### Milestone 2 — payment sandbox (after administrator supplies credentials)
- Add selected provider credentials in secret management.
- Configure sandbox webhook and callback URLs.
- Test successful, failed, cancelled, delayed, duplicated, and refunded transactions.
- Verify USD/KES presentation and reconciliation.

Acceptance: only verified provider events activate entitlements; duplicate webhook delivery has no duplicate effect.

### Milestone 3 — local production payments (after merchant approval)
- Complete provider onboarding and compliance checks.
- Configure live credentials and signed webhooks.
- Test low-value live transaction and refund under controlled approval.
- Monitor settlement and reconcile bank/provider reports.

Acceptance: customer sees accurate amount/currency, receipt is issued, and ledger reconciles to provider settlement.

### Milestone 4 — service monetization
- Connect music submission entitlements and administrator review.
- Add employer billing and promoted listings.
- Add AI credits/limits and premium course/studio products.
- Add invoices, refunds, finance reporting, and customer support workflows.

### Milestone 5 — platform completion
- Complete member authentication and return-to-task flow.
- Complete persistent music upload, approval, catalogue, and playback.
- Complete job search, CV upload, and application tracking.
- Complete community media storage and sharing.
- Complete AI workspace, approved knowledge retrieval, and usage metering.
- Prepare isolated trading integration and demo environment.

## 11. Launch gates

Do not call RED PLANET commercially ready until:

- Production domain serves the intended application release.
- Authentication, email confirmation, and session persistence pass.
- Storage upload, retrieval, permissions, and recovery pass.
- Database migrations and RLS policies are reviewed.
- Payment provider is merchant-approved and configured.
- Sandbox tests pass before live credentials are enabled.
- Refund, cancellation, renewal, and reconciliation paths are tested.
- Terms, privacy, subscription cancellation, content rights, and refund policies are published.
- Kenya-specific tax, data-protection, consumer, and payment obligations are reviewed with qualified advisers.
- Monitoring, backups, incident response, and administrator audit trails are operational.

**Non-negotiable:** No payment credentials are committed to the repository, no production payment is simulated, and no customer is charged until the administrator has configured and approved the provider.
