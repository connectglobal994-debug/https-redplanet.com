# RED PLANET — Deployment Readiness Handoff

**Audit date:** 2 December 2026  
**Scope:** staging and release preparation only. Production domain, production DNS, and `main` remain unchanged.

## 1. Current hosting decision

The latest recorded decision is to remain on Vercel Hobby while staging is validated, then consider Pro after staging acceptance. Keep the current daily job-ingestion schedule (`0 0 * * *`) during Hobby use. AWS Amplify/EventBridge/Lambda was an earlier option and is not the current execution path.

- Vercel project: `redplanet-preview`
- Git repository: `connectglobal994-debug/https-redplanet.com`
- Staging branch: `integration/red-planet-platform-reconciled`
- Verified staging commit: `b17ec028d40996ff677de950f7b6e571d69830ca`
- Staging deployment: `READY`; Next.js production build completed; GitHub status rollup `SUCCESS` (Vercel success, preview comments success, Supabase Preview skipped).
- Project plan: Hobby.

## 2. Production is NOT release-ready

Read-only Vercel inspection found: the latest recorded production deployment belongs to `fix/ci-typescript-errors` and failed because its cron expression `0 */6 * * *` exceeds Hobby's daily cron limit. The integration branch's `vercel.json` has been changed to a daily schedule, but this does not repair the failed production deployment until a separately approved release.

The Vercel project has `redplanet.com` and `www.redplanet.com` attached, but external DNS inspection reports a mismatch: apex A record `104.18.26.246`; `www` CNAME `manus.space`; nameservers `ns61.domaincontrol.com` and `ns62.domaincontrol.com`. Vercel marks the domain configuration misconfigured. Do not change DNS until the owner explicitly approves the cutover and the replacement site has passed acceptance.

## 3. Vercel environment configuration

The inspected Vercel project currently reports zero environment variables. Configure values through Vercel's encrypted environment-variable interface, never commit `.env` files or paste secrets into chat.

| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Server-side Supabase project URL |
| `SUPABASE_ANON_KEY` | Authenticated user verification and account sessions |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only privileged database operations; never expose to browser |
| `ADMIN_UPLOAD_PASSWORD` | Legacy admin upload login; replace with role-based identity before production |
| `ADMIN_SESSION_SECRET` | Signs the legacy admin session cookie |
| `BLOB_READ_WRITE_TOKEN` | Durable media/blob storage |
| `CRON_SECRET` | Protects scheduled job ingestion endpoint |
| `RESEND_API_KEY` | Transactional email provider |
| `RESEND_FROM_EMAIL` | Verified sender address |
| `NEXT_PUBLIC_SITE_URL` | Canonical application URL |
| `ANTHROPIC_API_KEY` | Optional server-side AI provider |
| `GEMINI_API_KEY` | Optional server-side AI provider |

`OPENAI_API_KEY` is required as a Supabase Edge Function secret for AI Teacher if that function uses OpenAI; it is not a browser variable. Confirm exact provider usage before adding optional keys.

## 4. Supabase and permissions

- The source browser config references project `jizyoxviuaegmihezaih`; this matches the previously identified Red Planet development project.
- The integration branch contains 31 SQL migration files and 9 Edge Function folders. This is source inventory only; applied migration history and deployed function status are unverified.
- Supabase access is awaiting owner OAuth authorization. Do not run migrations, change Auth settings, deploy functions, or write to the database until project identity, migration history, backup, and rollback plan are confirmed.
- Source migrations define profiles, user roles, studio membership, Team OS tasks/KPIs/training, trading workspaces, jobs, social workflows, and RLS policies. Test owner/member/manager/admin and tenant isolation with separate accounts before production.
- The current legacy admin login uses a shared password and signed cookie. It does not constitute the complete role-based access model in the master blueprint; MFA, rate limiting, revocation, and audit review remain required.

## 5. Product integration status

- Trading website: setup/read-only presentation. Its API stores per-user demo risk preferences with `bot_enabled=false`; it does not execute broker orders.
- Trading bot: keep isolated. Future connection requires a private authenticated API from the Windows/VPS MT5 worker, demo-first testing, account identity checks, risk validation, audit trail, emergency stop, and separate live-trading approval. Never place MT5 credentials in the website or browser.
- AI Teacher, payments, music generation, social OAuth/publishing, email delivery, durable storage, and account/RLS flows require provider and live-service testing. A folder or migration in Git is not proof that a service is deployed.
- Physical phone permissions are granted by the owner on the device or provider login, only for the exact approved use (for example notifications, camera/QR pairing, or an official WhatsApp Business connection). Do not request blanket phone access.

## 6. Owner actions required before release

1. Complete Supabase authorization so the development project's applied migrations, Edge Functions, Auth settings, and RLS can be inspected read-only.
2. Add the required encrypted Vercel environment values for Preview only, using the confirmed development Supabase project.
3. Test registration, sign-in, recovery, role grants, private studio access, Team OS, member forms, media upload, email, and AI Teacher with separate test accounts.
4. Complete the staging browser/mobile acceptance review.
5. Separately approve any production branch change, Vercel production deployment, DNS change, or plan upgrade.
6. Only after the website and bot have independent demo evidence, authorize the private trading bridge integration.

## 7. Release rule

Do not describe the platform as production-ready until DNS/server ownership, environment variables, database migrations, deployed functions, authentication/RLS, storage, provider webhooks, automated tests, monitoring, backup/restore, rollback, and owner acceptance have passed.
