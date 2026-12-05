# RED PLANET Main Platform Consolidation & Domain Cutover

**Date:** 2026-12-05  
**Working branch:** `feat/red-planet-main-platform-consolidation`  
**Starting source:** `nextjs-portal-migration`  
**Vercel project:** `redplanet-preview` (`prj_st5MzaPo9DXwgcPR9ZANlZ9pcxF1`)

## Objective

Make the upgraded Next.js RED PLANET application the canonical website at `redplanet.com`. Keep the existing legacy source intact in Git and preserve historical TV pages in `archive/legacy-red-planet-tv/2026-12-05/`. RED PLANET TV becomes a destination within the platform at `/tv`, not the homepage or a competing site.

## Verified starting facts

- Vercel project `redplanet-preview` is linked to `connectglobal994-debug/https-redplanet.com` and uses Next.js.
- Vercel project domain records show `redplanet.com` redirecting to `www.redplanet.com`; `www.redplanet.com` is attached to the `nextjs-portal-migration` Git branch and marked verified.
- The project's `redplanet-preview.vercel.app` hostname is also attached.
- The source already has Next.js destinations for Music, TV, AI, Growth Studio, Academy, Jobs, Research, Trading, Invest, Members and Real Estate.
- The source has a database-backed public TV route at `/tv` and a read-only catalogue endpoint at `/api/tv`. The route consumes published TV channels, programs and editorial records. The old `app/tv/page.tsx` sample-feed implementation was superseded in the starting branch by the database-backed TV page.
- The old static public files `public/tv.html` and `public/admin-tv.html` remain alongside the Next.js routes. They are copied into the archive on this branch; originals have not been deleted.
- The current Vercel project has a preview environment with branch-scoped development Supabase configuration, but no confirmed complete set of environment values for the new canonical branch. Never expose/decrypt secrets in audit output.
- The development Supabase project has application tables for TV, music, social workflows, jobs, academy, trading workspaces, memberships and automation. It contains existing data; it is not a disposable test database.
- Supabase development has the TV editorial, TV streaming and Mux live-provider migrations recorded, and an active `ai-teacher` Edge Function. This does not prove that Mux, media storage, provider credentials or live broadcast are configured end-to-end.
- Supabase security checks currently report warnings including leaked-password protection disabled, callable SECURITY DEFINER helpers, and multiple permissive RLS policies. These require review before production cutover.

## Product structure

- `/` — RED PLANET main platform, brand story, product/service directory and clear calls to action.
- `/music` — music catalogue, artist submissions, private upload/review/publishing and playback.
- `/tv` — TV station, published channels/programs and reviewed editorial stories.
- `/growth` — marketing and growth services, social channel connections, campaign operations, content calendar, publishing queue, customer-care workflows, analytics and client workspaces.
- `/ai`, `/academy`, `/jobs`, `/research`, `/invest`, `/real-estate`, `/members` — platform destinations with shared identity and service-specific permissions.
- `/trading` — separate web workspace and permissions. Python/MT5 execution remains a separate service with isolated credentials, demo-first verification and independent risk controls.

## Engineering sequence

### Phase 1 — preserve and map
1. Keep this branch separate from `main` and from the domain-assigned `nextjs-portal-migration` branch.
2. Preserve the legacy TV source copies and create a route/asset dependency inventory.
3. Inventory all static legacy pages still linked by Next.js navigation. Do not move shared CSS, JavaScript, audio, images, Supabase configuration or workspaces until their consumers are mapped.
4. Verify source migrations against the development database ledger; never assume source files are deployed.

### Phase 2 — complete the main shell
1. Make the homepage the clear RED PLANET entry point, not a TV landing page.
2. Promote Growth Studio / Marketing as a first-class platform service.
3. Ensure the global navigation and footer expose the main destinations without routing users into obsolete HTML pages where an upgraded Next.js destination exists.
4. Preserve working original artist/team workspaces until the new equivalents are tested.

### Phase 3 — complete TV station
1. Keep the database-backed `/tv` catalogue route and verify public published-only reads.
2. Build a protected TV newsroom/admin route using server-side authorization, editorial roles, audit history and safe publishing transitions.
3. Verify private media uploads, review/approval, signed playback delivery, channel/program publishing and Mux live-stream lifecycle/webhooks.
4. Do not show demo channels, fake viewer counts, placeholder stream URLs or pretend live status.

### Phase 4 — complete Growth Studio / Marketing
1. Separate Red Planet-owned channels from client-owned connected accounts.
2. Implement provider OAuth, token storage server-side, scoped permissions and disconnect/revoke.
3. Build campaign planning, content calendar, media library, approval queue, scheduling, publish results, inbox and analytics.
4. Use only official provider APIs; mark unavailable integrations as setup-required.
5. Add client/tenant isolation, audit trail, approvals and rate limits. Do not auto-publish unreviewed content.

### Phase 5 — full service acceptance
- Accounts: sign-up, verification, persistent secure session, recovery, logout, role checks and MFA plan.
- Music: private upload, file validation, reviewer approval, public catalogue, playback and rights controls.
- TV: public catalogue, editorial draft/review/publish, approved media playback and live-provider test.
- Growth: OAuth, account ownership, content approvals, scheduling, publishing, inbox and analytics.
- AI / Academy: AI Teacher, course content, progress, quotas and secure provider configuration.
- Membership: entitlement checks, verified payment webhooks, refunds, cancellation and clear pricing status.
- Trading: separate account isolation, Python service contract, demo execution verification, risk limits and emergency stop.
- Jobs / Research / Invest / Real Estate: role checks, persistence, moderation and clear live-vs-preview status.

### Phase 6 — domain cutover
1. Verify environment variables on the candidate branch without revealing values; add only missing development credentials through encrypted Vercel settings.
2. Deploy a Preview from this branch and pass build, lint, type checks, unit/integration tests and browser/mobile acceptance.
3. Verify Auth callback URLs, email sender, storage buckets, OAuth callback URLs, API allowlists, cron and webhook endpoints for the canonical hostname.
4. Verify database backup/restore and media-object backup before any destructive migration.
5. Stage a production deployment from the exact tested commit.
6. Only after owner acceptance, change the Vercel production branch/domain assignment and DNS as required. Preserve the previous deployment for rollback.
7. Keep the old source and archive in Git; do not delete the original repository.

## Non-negotiable release safeguards

- No production deployment, DNS mutation, branch reassignment, production database migration or live provider action in this engineering branch without separate explicit release approval.
- No destructive deletion of legacy files or media until the replacement has passed acceptance and backups are verified.
- Never place Supabase service-role keys, AI keys, social OAuth tokens, Mux secrets, payment credentials or MT5 credentials in browser code or Git.
- Never describe an integration as live until a real authenticated test proves it.
- Keep all production user data intact. Development database is also treated as persistent and non-disposable.
