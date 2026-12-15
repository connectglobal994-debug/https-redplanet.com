> **Domain update (2026-12-15):** The canonical public domain is now `https://www.xxxredplanet.com`, with `https://xxxredplanet.com` redirecting to it. This document contains historical `redplanet.com` references; use [LAUNCH_READINESS_XXXREDPLANET.md](./LAUNCH_READINESS_XXXREDPLANET.md) for current launch URLs, Auth redirects, email, payment, and release gates. Do not use the old domain values in production configuration.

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

## Vercel preview environment

The `feature/tv-backend-connection` Preview target is configured with the development project's public URL and publishable key. Preview testing therefore remains isolated from production. The preview branch does not have a service-role credential configured; server-side admin endpoints that require it may return a safe `503` until an authorized developer adds the development service-role key to the Preview environment for this branch.

Production URL and publishable key variables are configured separately against the production project. The production service-role variable is intentionally blank until the production key is added.

## Security scan status after default-deny policy hardening

- 58/58 public tables have RLS enabled.
- Critical security findings: 0 at the last scan.
- Private audit/CRM/membership/payment/AI-usage/job-review tables have explicit deny-all policies for `anon` and `authenticated`; service-role backend access is retained.
- Six remaining Supabase warnings concern `SECURITY DEFINER` functions used by the RLS policy layer (including role checks). Those permissions are intentional for the current policy design and must not be revoked without replacing the dependent policies and re-testing them.
- Performance advisor still reports multiple permissive policies and unindexed foreign keys. These are optimization work, not evidence of a confirmed access-control bypass.

## Migration history reconciliation

The database was provisioned using the Supabase management connector, which records the migration execution timestamp in `supabase_migrations.schema_migrations.version`, while preserving the migration file name in its `name` field. That means the remote version values may not yet match the timestamp prefixes in the repository migration filenames.

Before any remote `db push`, reconcile the connector-generated execution timestamps with the checked-in migration file prefixes. A guarded Windows PowerShell script is included at `scripts/reconcile-production-migration-history.ps1`. It contains the 38 verified old/new version pairs for this production database, requires the exact production project reference, shows the migration list, and asks for a second confirmation before changing migration history. It does not execute SQL or alter app data.

To run it safely:

1. Check out `feature/tv-backend-connection` and pull the latest commits.
2. If needed, reset/set a production database password in Supabase Dashboard > Project Settings > Database. Do not send that password in chat.
3. Run `npx supabase login`, then link production with `npx supabase link --project-ref zvrlblrjrjklypxwjkyf`.
4. Run `powershell -ExecutionPolicy Bypass -File .\\scripts\\reconcile-production-migration-history.ps1`.
5. Review the final `npx supabase migration list`; only when every local production migration shows applied should a later migration be considered.

The script uses `supabase migration repair` to remove the connector-generated version markers and mark the matching repository versions as applied. This changes tracking metadata only; it does not run SQL. Do not run `db push` until the local/remote list has been reviewed and the exact pending migration list is understood. Never run `db reset --linked` against production.

## Vercel production environment

The following are configured for the Vercel `production` target:

- `SUPABASE_URL`: production project URL
- `SUPABASE_ANON_KEY`: production publishable key

The following variable is intentionally blank and must be populated before a production deployment:

- `SUPABASE_SERVICE_ROLE_KEY`: copy the private service-role/secret API key from the production Supabase project into Vercel as a **Sensitive** environment variable targeting **Production only**.

Never put the service-role key in `NEXT_PUBLIC_*`, browser scripts, source control, or chat. Do not use a development project's service-role key in production.

## Main AI workspace offline reference mode

The `/ai` page and `/api/chat` route also support the no-cost reference mode:

- The page checks the signed-in account session and enables the assistant only for an authenticated user.
- The default request sets `allowExternalLLM=false`, so no Anthropic, Gemini or OpenAI provider is called.
- The route uses the signed-in user's `rp_access_token` and the public Supabase key to read only published `visibility=team` rows from `rp_training_materials`. Supabase RLS remains the access-control boundary; it does not use the service-role key for offline retrieval.
- Answers are matching source excerpts labelled as offline references. The UI shows the course codes and titles used.
- External-model processing remains a separate explicit opt-in API path; the current page does not invoke it.

## AI Teacher no-cost offline reference mode

The AI Teacher is currently configured to run without making paid OpenAI model requests:

- Supabase Edge Function secret `AI_TEACHER_OFFLINE_MODE=true` is set in both production and development.
- The deployed function returns matching approved training excerpts with an explicit `offline_reference` mode label.
- If OpenAI is enabled later but returns `429 insufficient_quota` / `billing_hard_limit_reached`, the function falls back to the same approved-reference mode instead of returning a provider error.
- The browser portal labels these answers as offline reference retrieval. It does not claim that the model generated them.
- Five starter resources are published in `rp_training_materials`: RP-CORE-001, RP-TEAM-001, RP-AI-001, RP-OPS-001 and RP-MEDIA-001.
- The seed content is also stored in `supabase/seeds/ai_teacher_foundation.sql`.

No temporary test user has been created. The Team Portal / AI Teacher still requires a normal authenticated team account because JWT verification remains enabled. Do not weaken authentication to make the tutor public.

When the organization later adds OpenAI API balance, change `AI_TEACHER_OFFLINE_MODE` to `false` in Project Settings > Edge Functions > Secrets. Then test with a normal signed-in team account. Keep the fallback code: it automatically returns to offline references if OpenAI reports exhausted quota again.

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

## Music catalogue and artist submission flow
### Music publish permission and signed upload verification

- A verified permission check identified that the release/track RLS policies were present but the `authenticated` role lacked the DML grants required to reach them. Migration `20261204100000_music_staff_release_dml_grants.sql` now grants INSERT/UPDATE/DELETE on `releases` and `tracks` to `authenticated` in both environments. RLS still restricts those actions to `administrator` / `editor`.
- The signed upload URL endpoint now includes the returned Supabase token as the required `?token=` query parameter. The browser PUT uses that exact URL. Supabase documents the two-step REST flow as POST to `/object/upload/sign/{bucket}/{path}`, then PUT to the same path with the returned token. The token is valid for two hours.
- The catalogue only creates short-lived signed download URLs for items on the requested page. Search/sort/pagination happen before signing, avoiding signing the full catalogue on each request.
- The upload workflow has not yet been exercised with a real audio file end to end. It is build-verified and database-policy-verified; the first real submission should be done with an authorized artist account and reviewed by a staff account before promotion.


The production and development music schemas are provisioned. The current implementation uses:

- `rp_public_music_catalogue`: a read-only, security-barrier view exposing only approved release metadata and public delivery paths for published releases.
- `GET /api/tracks`: reads this public view and signs audio/cover delivery URLs from the private `rp-music-public` bucket using the public key plus the published-file storage RLS policy. No hardcoded example catalogue is returned.
- `/music/submit`: authenticated artist submission form.
- `POST /api/music/submissions/upload-url`: creates two-hour, one-time signed upload capabilities for the user's own folder in `rp-music-private`.
- `POST /api/music/submissions`: verifies uploaded objects, creates/updates the signed-in user's artist profile, saves a private draft, or transitions it to `submitted` under the existing RLS policy.
- `public/admin-music.html`: reviewer desk can publish the approved master and optional approved artwork to `rp-music-public`. Release/track rows are created and made public only after successful review/publication.
- `app/tv/page.tsx` uses the same `/api/tracks` endpoint as Music. It no longer falls back to bundled demo tracks.

Both Supabase projects have the music schema, the `artwork_delivery_path` column, the published artwork storage policy and the public catalogue view. As of this deployment, both music catalogues contain zero tracks/releases/submissions. The empty catalogue is deliberate until the first real artist master is submitted, reviewed and published.

Music-generation jobs remain separate from upload/review. The `generate-music` Edge Function requires `MUSIC_PROVIDER_URL` and `MUSIC_PROVIDER_API_KEY` to be configured in the relevant Supabase project. No generated audio is claimed to exist before provider credentials, a real provider response and successful private audio ingestion have been tested.

## Older public repository audit

The older full portal source is the public repository [redplanetsystem/redplanet.com](https://github.com/redplanetsystem/redplanet.com). Its README describes the Red Planet TV and Music broadcasting hub, including live/on-demand broadcast, original video, music streaming and automated news. The README's clone instructions still reference the earlier owner/name `redplanetsite001/redplanet.com`; GitHub currently resolves that repository to `redplanetsystem/redplanet.com`.

Relevant legacy source files:
- `app/tv/page.tsx`: first full RedPlanet.tv page, with satellite channel selector, auto/manual channel rotation, video theatre, news/weather ticker, and anchor chat.
- `app/tv/LiveTV.tsx`: CRT-style live signals / telemetry monitor used in the portal home dashboard.
- `components/Mars3DHero.tsx`: 3D Mars hero with orbital relay telemetry.
- `components/Navbar.tsx`, `components/Footer.tsx`, `context/PlayerContext.tsx`, `components/MusicPlayer.tsx`, `app/music/page.tsx`: the legacy navigation, shared player and Music section.

Important audit finding: the original TV page contains three bundled channel definitions with sample MP4 URLs, a hardcoded ticker and a simulated welcome/chat flow; it does not contain the RNN design from the supplied screenshot. The repository tree has no `public/` image/video asset directory. Treat it as the legacy functional/design reference, not as the source of the exact newer RNN hero composition. The current portal's backend-connected TV page preserves the channel/editorial concept but replaces sample data with published Supabase content and disables unimplemented chat.

The separately connected public repo [connectglobal994-debug/red-planet-main](https://github.com/connectglobal994-debug/red-planet-main) was created on 2026-03-26. Its contents are an earlier recruitment/application site (`red_planet_final_website.html`, `red_planet_real_form.html`, `style.css`); its historical `CNAME` file contained `www.redplanetmedia.com`. It is not the RNN TV website.

The exact RNN screenshot strings/layout (News / Channels / Schedule / About, “THE SIGNAL FROM MARS”, “RNN”, “PEOPLE / PLACES / PROGRESS”) were not found in either accessible legacy repository. `openredplanet.com` / `openredplant.com` also do not resolve to a connected GitHub repository or a domain in the connected Vercel team. The Vercel team currently exposes the `redplanet-preview` project and the verified `redplanet.com` domain only; `redplanet.tv` is not registered in that Vercel team. Therefore the external RNN site's exact front-end source/hosting remains a separate integration item.

## Original Red Planet TV lineage and current RNN site
### RNN cross-origin API contract

The public TV and Music GET endpoints now allow browser requests from `https://redplanet.tv` and `https://www.redplanet.tv`, plus the canonical `redplanet.com` origins. Only GET and OPTIONS are allowed; no credentials are allowed or needed for these public catalogue reads.

After the feature branch is merged and production is promoted, the existing RNN frontend can consume:

- `GET https://redplanet.com/api/tv` — published channels, programmes, articles and one-hour signed media URLs.
- `GET https://redplanet.com/api/tracks` — published music tracks and one-hour signed audio/artwork URLs.

Example browser integration for the RNN site:

```js
const RP_API = 'https://redplanet.com';

const [tvResponse, musicResponse] = await Promise.all([
  fetch(RP_API + '/api/tv'),
  fetch(RP_API + '/api/tracks'),
]);

if (!tvResponse.ok || !musicResponse.ok) {
  throw new Error('Red Planet broadcast catalogue is unavailable.');
}

const [tv, music] = await Promise.all([
  tvResponse.json(),
  musicResponse.json(),
]);

// Render tv.channels / tv.programs / tv.articles
// Render music.tracks in the RNN music player
```

Do not copy service-role keys or other secrets into the RNN browser application. The public API and signed media URLs are the only intended browser integration surface.


The older TV implementation in this repository was traced to:
- `655d53ed3c6de6fc08fa7bd577cae6e121e99f6b`: original `tv.html` Red Planet Broadcast Network editorial layout (music news, Red Planet updates, collaborations, football, world & culture).
- `85a3cbd66737c7b6ec5f286d6966750e68a2ba3e`: later `tv.html` revision adding the published `tv_articles` feed.
- `dcee2469823d7dd68948f0593b7b5270ff1f8b8b`: original `admin-tv.html` editorial review desk.

The current portal's `/tv` is the Next.js TV player/editorial surface. It uses `/api/tv` for published channels/programmes/articles and the same `/api/tracks` published music catalogue as `/music`. It now links to the existing external `https://redplanet.tv` RNN site so visitors can reach the exact RNN experience shown in the supplied screenshot.

The screenshot-specific RNN hero artwork/layout itself is not present in the current GitHub/Vercel project. An earlier Library text inventory mentions a local `RedPlanet_Main_Components_20261118.zip`, but the archive bytes are not attached or available in the connected Library. Do not replace the external RNN site or recreate its distinctive artwork from a guess. To merge that exact RNN design into the portal source, obtain the original ZIP/repository and the Vercel/Cloudflare hosting project that owns `redplanet.tv`.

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
