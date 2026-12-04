# Red Planet Production Deployment Checklist

Last updated: 2026-12-04

## Production Supabase project

- Project: `red-planet-production`
- Project ref: `zvrlblrjrjklypxwjkyf`
- Region: `ap-south-1` (Mumbai)
- Project URL: `https://zvrlblrjrjklypxwjkyf.supabase.co`
- Development project remains separate: `jizyoxviuaegmihezaih`
- Do not copy development customer, user, payment, trading, or private media data into production without a separately approved data migration.

## Supabase CLI target selection

`supabase/config.toml` uses the environment-neutral local project name `red-planet-platform`; it no longer embeds the development project reference. The hosted project is selected explicitly when linking the CLI:

- Development: `npx supabase link --project-ref jizyoxviuaegmihezaih`
- Production: `npx supabase link --project-ref zvrlblrjrjklypxwjkyf`

Before any remote migration command, verify which project is linked. Do not run `db push` against production until the full migration history has been reviewed and the production target has been explicitly confirmed. The production schema described below is already applied.

## Database migration state

The repository migrations have been applied to the production project. A production catch-up migration records the verified development-only schema additions that were missing from the repository migration history. The production database currently has 58 public tables and row-level security enabled on all 58.

Production-only setup still requires a real administrator account and initial content. Do not assign administrator or TV producer privileges to an unverified account.

## Vercel production environment

The following are configured for the Vercel `production` target:

- `SUPABASE_URL`: production project URL
- `SUPABASE_ANON_KEY`: production publishable key

The following variable is intentionally blank and must be populated before a production deployment:

- `SUPABASE_SERVICE_ROLE_KEY`: copy the private service-role/secret API key from the production Supabase project into Vercel as a **Sensitive** environment variable targeting **Production only**.

Never put the service-role key in `NEXT_PUBLIC_*`, browser scripts, source control, or chat. Do not use a development project's service-role key in production.

## Supabase Auth configuration

In the production Supabase dashboard, configure Authentication > URL Configuration:

- Site URL: `https://redplanet.com`
- Additional redirect URL: `https://redplanet.com/team-portal.html`
- Additional redirect URL: `https://www.redplanet.com/team-portal.html`

Confirm the production email sender/SMTP configuration and email confirmation flow before opening public registration. Do not disable email confirmation simply to bypass setup.

## Supabase Edge Function secrets

All nine existing application Edge Functions are deployed. Supabase's project-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` runtime variables are supplied by Supabase. Add the provider-specific values below under Project Settings > Edge Functions > Secrets.

### AI Teacher

Required:
- `OPENAI_API_KEY`

Optional:
- `OPENAI_MODEL` (defaults to `gpt-4.1-mini`)
- `ALLOWED_ORIGINS` (defaults to allowing `https://redplanet.com` and `https://www.redplanet.com`)

### PayPal

Required for checkout/capture/webhooks:
- `PAYPAL_ENV` (`sandbox` initially; change to `live` only after provider verification)
- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `PAYPAL_WEBHOOK_ID` (webhook)
- `PAYPAL_PLAN_CATALOG` (server-side JSON plan catalogue)
- `ALLOWED_ORIGIN` (`https://redplanet.com`)
- `RP_SITE_URL` (`https://redplanet.com`)

### Flutterwave

Required for checkout/webhooks:
- `FLW_SECRET_KEY`
- `FLW_WEBHOOK_SECRET_HASH`
- `FLW_PLAN_CATALOG` (server-side JSON plan catalogue)
- `ALLOWED_ORIGIN` (`https://redplanet.com`)
- `RP_SITE_URL` (`https://redplanet.com`)

### Music generation

Required to enable provider generation:
- `MUSIC_PROVIDER_URL`
- `MUSIC_PROVIDER_API_KEY`
- `ALLOWED_ORIGIN` (`https://redplanet.com`)

Provider secrets must be created directly in the production project. Do not copy development provider credentials into production without checking that they belong to the intended live/sandbox merchant accounts.

## First production administrator

1. Configure Auth URLs and email delivery.
2. Register the designated founder/administrator account on the production site and complete email verification.
3. In the production SQL Editor, replace the email below with that verified account's exact address and run:

```sql
insert into public.user_roles (user_id, role)
select id, 'administrator'
from auth.users
where lower(email) = lower('REPLACE_WITH_VERIFIED_ADMIN_EMAIL')
on conflict (user_id, role) do nothing;
```

4. Sign in again and verify that the administrator-only portal functions are available.

Grant `tv_producer` only to an explicitly approved production account after the administrator account is verified.

## TV production setup

- Private storage bucket `rp-tv-media` is created (50 MB per object, video/image MIME allowlist).
- TV upload/read/update/delete storage policies are restricted to `administrator`, `platform_owner`, and `tv_producer`.
- Publish at least one channel, one programme, and one approved video asset before calling the TV service operational.
- The public TV catalogue returns published items only and signs private media links for one hour.
- Live stream ingest/transcoding and real-time moderated chat are not included in the current deployment.

## Release gates

Do not merge/promote the production release until all are complete:

- [ ] Production `SUPABASE_SERVICE_ROLE_KEY` added to Vercel (Sensitive, Production target).
- [ ] Production Auth site URL, redirect URLs and email delivery verified.
- [ ] AI Teacher `OPENAI_API_KEY` added and tested with a verified team account.
- [ ] Designated production administrator account created and role granted.
- [ ] TV producer assigned and first channel/programme/media published.
- [ ] PayPal and Flutterwave secrets added and sandbox webhook tests passed before any live-mode switch.
- [ ] Music provider credentials added and test generation completed, if music generation is being enabled at launch.
- [ ] Production API smoke tests and browser end-to-end tests passed.
- [ ] Supabase security warnings reviewed; do not dismiss findings solely because they are inherited from development.
