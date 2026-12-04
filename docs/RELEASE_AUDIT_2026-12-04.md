# RED PLANET Release Audit — 4 December 2026

**Repository:** `connectglobal994-debug/https-redplanet.com`  
**Vercel project:** `redplanet-preview`  
**Production deployment inspected:** `dpl_7gqFTD2hNhQJZCem9hDoAQBSAt3z`  
**Production source branch:** `nextjs-portal-migration`  
**Production source commit:** `daf055aa7544890f6aeac93548fb0f36c78713a7`  
**Release baseline branch created:** `release/red-planet-production` (from the inspected production commit)

## Executive status

The production homepage responds with HTTP 200 and the music catalogue API responds with HTTP 200. The latest inspected deployment is READY. That does not mean all departments are operational.

The first cross-department production failure has been identified from Vercel runtime logs: requests to News, Social Platforms and Jobs fail with Supabase HTTP 401, `Invalid API key`. The deployed server helper `lib/supabaseAdmin.ts` authenticates these requests with `SUPABASE_SERVICE_ROLE_KEY`.

Vercel production environment metadata contains a `SUPABASE_SERVICE_ROLE_KEY` entry explicitly described as an **empty fail-closed placeholder**. It also contains production `SUPABASE_URL` and `SUPABASE_ANON_KEY` entries. The production service-role key must be added/verified from the production Supabase project's API settings. Never put it in Git, frontend code, or chat. After the owner saves it in Vercel, trigger a new deployment and retest.

## Verified production smoke tests

| Endpoint | Observed result | Interpretation |
|---|---:|---|
| Homepage | 200 | Page renders |
| `/api/tracks` | 200 | Music catalogue returns 7 tracks |
| `/api/news` | 503 | Server logs show Supabase 401 invalid API key |
| `/api/social/platforms` | 503 | Server logs show Supabase 401 invalid API key |
| `/api/jobs` | 503 | Server logs show Supabase 401 invalid API key |
| `/api/invest` | 503 | CRM persistence not configured |
| `/api/trading/workspace` | 401 | Authentication required; expected for anonymous request |
| `/api/research` | 401 | Authentication required; expected for anonymous request |
| `/api/tv` | 404 on tested deployment URL | Route/deployment mismatch requires follow-up |

The 401 errors on the three server-backed feeds are not explained by missing table grants alone. Direct production SQL inspection showed service_role table privileges on `news_articles`, `social_platform_catalog`, and `rp_jobs`. Correct the credential configuration first; do not loosen RLS or grant broader public access as a workaround.

## Supabase project and migration inventory

- Development project: `jizyoxviuaegmihezaih` — ACTIVE_HEALTHY — 50 recorded migrations.
- Production project: `zvrlblrjrjklypxwjkyf` — ACTIVE_HEALTHY — 42 recorded migrations.

The ledgers differ. Ten migration names present in development were not present by name in the production ledger at inspection:

1. `service_role_api_grants`
2. `job_application_reviewer_workflow`
3. `academy_learning_foundation`
4. `academy_visibility_hardening`
5. `academy_enrollment_api_fix`
6. `ai_studio_usage_quotas`
7. `role_catalog_alignment`
8. `investor_enquiries_crm`
9. `scope_security_definer_helpers_to_current_user`
10. `enable_published_tv_catalog_api_reads`

Production also contains entries not present by name in development: `membership_leads_normalized_email_prerequisite` and `reconcile_development_schema`.

**Do not apply these ten migrations as a batch.** First inspect each source SQL file, compare the resulting schema/function/policy state in both databases, identify migrations already covered by equivalent reconciliations, and prepare an ordered, idempotent production migration plan with backup and rollback. The current production SQL inspection found service_role table privileges on the specific feeds, so the first fix is credential configuration, not broad grants.

## Security findings

Supabase production lint reported:
- Leaked-password protection disabled.
- Six SECURITY DEFINER functions callable by authenticated users; review whether each is intentionally exposed and constrain parameters/permissions.
- Multiple permissive RLS policies across jobs, news, research, academy, music and social tables. These are primarily performance warnings; do not merge or remove policies without proving equivalent authorization semantics.

The production `news_articles` grants also show broad table privileges for `anon`. Verify RLS is enabled and the public policy only exposes published rows. Do not broaden public write access.

## GitHub and release branch

- GitHub default branch is `main`.
- The production deployment currently comes from `nextjs-portal-migration`.
- GitHub reports `main` and `nextjs-portal-migration` have diverged (217 commits ahead / 134 behind in the compare response). They are not safe to merge blindly.
- A separate `release/red-planet-production` branch has been created from the exact currently deployed production commit. This is a protected working baseline only; it has not been configured as Vercel's production branch and no production deployment was triggered.
- Latest inspected GitHub CI run #222 passed lint, TypeScript, production build and dependency audit. An earlier run failed on a critical `cross-spawn` vulnerability; keep the patched lockfile and require the security audit on every release candidate.

## Immediate owner action required

1. In the Supabase dashboard, open the **production** project `zvrlblrjrjklypxwjkyf` → Project Settings → API Keys.
2. Copy the current server-only `service_role` secret key (not the anon/publishable key).
3. In Vercel → `redplanet-preview` → Settings → Environment Variables, set `SUPABASE_SERVICE_ROLE_KEY` for **Production** only. Do not send it in chat, do not add it to GitHub, and do not expose it as a `NEXT_PUBLIC_` variable.
4. Confirm `SUPABASE_URL` points to `https://zvrlblrjrjklypxwjkyf.supabase.co`. Keep `SUPABASE_ANON_KEY` as the production project's public anon/publishable key.
5. Redeploy the approved release commit so the new server-side value is loaded. Retest News, Social Platforms and Jobs and inspect fresh runtime logs.

If the service-role key is already set in the dashboard, rotate/create a new production key and replace the Vercel value rather than copying development credentials.

## Next engineering sequence

1. Repair and verify production Supabase server credentials; retest News, Social and Jobs.
2. Verify production URL/public key pairing and all Vercel environment scopes; keep development credentials isolated to preview branches.
3. Compare all 50 development and 42 production migrations by SQL effect, not just migration names; produce a reviewed production migration plan.
4. Fix News, Social and Jobs behavior and add automated API smoke tests that assert 200 plus expected response shape.
5. Investigate TV route 404 and investor CRM persistence.
6. Test signup, email verification, password recovery, roles, RLS and tenant isolation with separate normal/admin accounts.
7. Test payments in provider sandboxes, then music uploads/playback, AI Teacher, Team OS, Research and Trading demo flows.
8. Run full CI, security audit, Vercel preview acceptance, backup/restore and rollback checks before any production branch/domain change.

## Change log

- Created `release/red-planet-production` from deployed commit `daf055aa7544890f6aeac93548fb0f36c78713a7`.
- No production database writes, migrations, secret changes, PR merges, Vercel project-setting changes or production deployments were performed during this audit.
