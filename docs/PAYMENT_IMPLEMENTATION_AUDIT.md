# RED PLANET Payment Implementation Audit

## Verified implementation

The active Next.js deployment is built from the `fix/canonical-account-music-flow` branch in the `redplanet-preview` Vercel project. The account flow uses Supabase Auth, an HttpOnly access/refresh cookie bridge, a role lookup through `user_roles`, and a persistent profile API.

Both connected Supabase projects already contain `memberships`, `payment_intents`, `payment_records`, `payment_webhook_events`, and `payment_refunds`.

Production already has the payment activation functions `complete_paypal_membership_payment` and `complete_verified_provider_membership_payment`.

Existing Edge Functions: `flutterwave-list-plans`, `flutterwave-create-checkout`, `flutterwave-webhook`, `paypal-list-plans`, `paypal-create-order`, `paypal-capture-order`, and `paypal-webhook`.

Plan amounts are controlled by server-side JSON catalogues `FLW_PLAN_CATALOG` and `PAYPAL_PLAN_CATALOG`; each plan contains `amount_minor`, `currency`, and `period_days`. The browser does not supply the amount. Payment records use integer minor units and webhook handlers verify provider events before membership activation. The current create-order/capture functions are one-time checkout flows; automatic recurring subscription billing, renewal and cancellation are not yet implemented or verified.

## Gaps to close

1. There is no separate membership-plan table or provider-configuration table in the current schema. The Edge Function secret catalogues are the current plan source of truth.
2. The current Flutterwave checkout endpoint uses the plan currency directly. It does not yet implement a method-specific live USD-to-KES quote for M-Pesa.
3. The old public billing page displayed direct personal payment contact details. These must not be presented as a verified business checkout destination.
4. The provider plan-list endpoints previously exposed plan catalogues without a separate explicit global checkout enablement switch. A catalogue being present must not itself permit charges.
5. The existing local-payment UI label implied M-Pesa, cards and bank transfer were all available through the same checkout path. That is not yet proven for each merchant channel.
6. Merchant approvals, sandbox credentials, webhook registration and live settlement capabilities have not been verified in this audit.

## Release controls

- Checkout remains disabled unless the server-side `PAYMENTS_CHECKOUT_ENABLED=true` flag is explicitly set.
- Provider plan-list endpoints return a non-secret readiness flag. A plan catalogue alone is not enough to mark checkout ready.
- Membership prices remain USD in the public catalogue.
- M-Pesa remains pending until a method-specific KES quote and transaction-verification path is implemented.
- No credentials, account numbers, webhook secrets or sandbox values are committed.
- No production database schema or data is changed.

## Manual setup later

Configure secrets only through Supabase Edge Function Secrets after the provider account is approved. Never place provider secrets in browser-visible variables or repository files.

### Flutterwave
- `FLW_SECRET_KEY`
- `FLW_WEBHOOK_SECRET_HASH`
- `FLW_PLAN_CATALOG`
- `PAYMENTS_CHECKOUT_ENABLED`
- `PAYMENTS_ENVIRONMENT` (`sandbox` or `live`)
- `ALLOWED_ORIGIN`
- `RP_SITE_URL`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

### PayPal (optional international method)
- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `PAYPAL_WEBHOOK_ID`
- `PAYPAL_PLAN_CATALOG`
- `PAYPAL_ENV` (`sandbox` or `live`)
- Shared settings above.

Example USD plan catalogue shape (values remain administrator-managed server secrets):

    {"pro_monthly":{"amount_minor":999,"currency":"USD","period_days":30},"pro_annual":{"amount_minor":9900,"currency":"USD","period_days":365}}

The explicit checkout switch must remain unset/false until sandbox validation is complete. Live activation requires separate approval. Until recurring billing is implemented, the monthly and annual options grant 30-day and 365-day access terms respectively; they must not be described as automatic renewals.
