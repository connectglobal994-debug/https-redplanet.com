# RED PLANET AI plans and pricing

## Approved catalogue

All amounts are USD. Prices are fixed in the server-side plan catalogue and checked again by both hosted checkout providers.

| Tier | Monthly | Annual | Annual saving |
|---|---:|---:|---:|
| Free | $0 | $0 | — |
| Basic | $9.99 | $99 | $20.88 |
| Pro | $20 | $199 | $41 |

Annual terms are 365 days. Monthly terms are 30 days. Annual prices equal ten monthly payments (two months free).

## Entitlements and usage limits

The authenticated server resolves paid access only from a provider-verified `memberships` row with status `active` and a future `current_period_end`. Unknown, pending, past-due, cancelled, refunded/expired or unverified states resolve to Free.

| Tier | Requests/minute | AI answers/day | Max request context |
|---|---:|---:|---:|
| Free | 3 | 10 | 12,000 characters |
| Basic | 10 | 100 | 40,000 characters |
| Pro | 20 | 500 | 100,000 characters |

- Free: limited AI answers and offline knowledge/reference access.
- Basic: core model access, offline knowledge, saved conversations/projects and file analysis within Basic limits.
- Pro: higher limits, web research and citations, expanded project/file allowances and supported advanced tools.
- The chat API checks the tier server-side. Free cannot access saved projects/file analysis; web research is Pro-only.
- The quota RPC is service-role-only and applies before both offline and external-model answers.

## Provider catalogue configuration

The secret JSON values must be configured separately in Supabase Edge Function Secrets. Never commit credentials or paste them into chat.

Use these exact catalogue entries in both `FLW_PLAN_CATALOG` and `PAYPAL_PLAN_CATALOG`:

```json
{
  "basic_monthly": {"amount_minor": 999, "currency": "USD", "period_days": 30},
  "basic_annual": {"amount_minor": 9900, "currency": "USD", "period_days": 365},
  "pro_monthly": {"amount_minor": 2000, "currency": "USD", "period_days": 30},
  "pro_annual": {"amount_minor": 19900, "currency": "USD", "period_days": 365}
}
```

Both provider checkout handlers reject any catalogue amount or term that differs from this approved catalogue. Provider plan-list endpoints report checkout enabled only when all four entries match and the provider environment, credentials and webhook configuration are present.

## Important launch boundary

The current provider implementations create one-time hosted checkout orders and grant a fixed 30- or 365-day term after verified payment. This does **not** constitute automatic recurring billing. Do not describe these as auto-renewing subscriptions until provider subscription creation, renewal webhooks, cancellation, failed-renewal grace handling and sandbox tests are implemented.

Checkout remains disabled until the administrator configures the approved provider catalogues and enables a verified sandbox. Live billing requires separate operational readiness and explicit release approval.
