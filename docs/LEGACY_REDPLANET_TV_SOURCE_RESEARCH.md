# Legacy Red Planet TV source research

Date: 2026-12-04

## Finding

The best confirmed GitHub source for the earlier Red Planet broadcast application is the public repository:

- [redplanetsystem/redplanet.com](https://github.com/redplanetsystem/redplanet.com)
- The older portal README in this repository points to `https://github.com/redplanetsite001/redplanet.com.git`; GitHub now redirects that repository to `redplanetsystem/redplanet.com`.
- The repository is public and readable, but the connected GitHub identity has pull access only (no push/admin permission). Work must therefore be copied/adapted into this owned repository, not pushed to the upstream source.

## Relevant source files

The upstream `main`, `feat/cinematic-ui` and `feat/cinematic-backend` branches contain the same original TV page/component revisions:

| Upstream file | Purpose | Integration note |
|---|---|---|
| `app/tv/page.tsx` | Original RedPlanet.tv channel/player page, broadcast channels, channel switcher, music tray and AI-anchor chat | The channel array uses sample Google video URLs; signal values, ticker items and initial chat are demo content. Reuse layout/brand structure only, not those values. |
| `app/tv/LiveTV.tsx` | CRT monitor, live-news ticker and status panel | It contains a static `DEMO_FEED` fallback and a browser-exposed Finnhub key pattern. Do not use the demo fallback or expose a provider key in browser code. |
| `components/Mars3DHero.tsx` | Original procedural 3D Mars globe, orbital ring, stars and satellite-style ticker | This is source code for a Mars visual, not the RNN poster image shown in the later screenshot. Its original ticker text includes hardcoded illustrative telemetry; it must be replaced with published data or clearly labeled static world-building text. |
| `components/Navbar.tsx` | Red Planet navigation and syndicate channel menu | A design reference for the portal's existing navigation. |
| `app/globals.css` | Cosmic CRT/scanline/glassmorphism styles | Reuse compatible style tokens selectively; the current portal already has its own global design system. |
| `app/api/streaming/route.ts` | Local JSON-file stream storage | Not suitable for production multi-user publishing; use the current Supabase-backed TV API. |
| `app/api/tracks/route.ts` and `lib/tracks.ts` | Original static seed catalogue plus local uploaded tracks | Do not restore the static catalogue; current Music and TV both use the published Supabase catalogue. |

## Verified source history

- **2026-07-25** — Initial Red Planet portal repository commit, author listed as `redplanetsite001`.
- **2026-07-26** — `c1a73e7463c449a6110f5ed0b5f943cd297e6395`, titled *Enterprise Red Planet TV & Neural Core release v2.0*. It introduced `app/tv/page.tsx`, `components/Mars3DHero.tsx`, the portal music player, chat/API modules and supporting site pages.
- **2026-07-28** — `150dcf015834ec254d7c3c1ace2cdcd98380a075`, merge of `feat/cinematic-ui`; the commit description calls for the Cosmic CRT/Analog Horror palette and the “RED PLANET & INTERZONE LIVE BROADCAST TV” monitor.
- **2026-07-30** — `5b55136dbe3221ccfb559a08435fb2f9793d90ad`, merge of `feat/cinematic-backend`.

The exact original UI files can be browsed at [upstream app/tv](https://github.com/redplanetsystem/redplanet.com/tree/main/app/tv), [Mars3DHero](https://github.com/redplanetsystem/redplanet.com/blob/main/components/Mars3DHero.tsx), and the [v2.0 TV release commit](https://github.com/redplanetsystem/redplanet.com/commit/c1a73e7463c449a6110f5ed0b5f943cd297e6395).

## Earlier March 2026 repository

The separate [connectglobal994-debug/red-planet-main](https://github.com/connectglobal994-debug/red-planet-main) repository begins on **2026-03-26**. Its historical `CNAME` was `www.redplanetmedia.com`; the repo's `red_planet_final_website.html` and associated forms are a landing/recruitment/application site, not the RNN broadcasting screen. Its name/date may match the older backup the team remembers, but its contents do not match the later RedPlanet News Network TV design.

## Public RNN identity cross-check

The public evidence aligns the RNN brand with the Mars-2285 broadcast concept:

- [redplanet.tv](https://redplanet.tv/) is publicly indexed as “Enter the Mars Colony — RedPlanet Command Center” and describes a secure transmission terminal / Mars Colony Network.
- [redplanet.tv/privacy](https://redplanet.tv/privacy) uses the paired date “May 26, 2026 (Earth) | Broadcast from May 26, 2285 (Mars)”.
- The [RedPlanet News Network YouTube broadcast](https://www.youtube.com/watch?v=K4HwTLHFwdY), published 2026-06-29, describes RNN as a nightly broadcast from New Olympus, Mars, in the year 2285, and links to `redplanet.tv`.
- [redplanet.com/contact](https://www.redplanet.com/contact) describes RedPlanet as a living world on Mars in 2285 and says the partnerships/advertising programme is still in development.

The screenshot's exact hero poster, the precise “THE SIGNAL FROM MARS” artwork, and its News / Channels / Schedule / About header were **not present** in the checked upstream repository tree, its three branches, or the accessible older `red-planet-main` tree. The upstream repository has no image/poster asset directory in its current 54-file tree. Therefore the older code is the right technical lineage, but it is not sufficient evidence to claim the screenshot's exact visual asset has been recovered.

The public spellings `OpenRedPlant.com` and `OpenRedPlanet.com` could not be verified from the available web/GitHub lookup. The reachable public identities found in this research are `redplanet.tv` and `redplanet.com`.

## Current integration direction

The current feature branch keeps the original broadcast intent while replacing unsafe/inaccurate prototype data:

- `GET /api/tv` is the source for published channels, programmes, editorial stories and approved signed media.
- `GET /api/tracks` is the source for approved published music and signed audio/artwork URLs.
- The APIs allow read-only CORS requests from `redplanet.tv` and `www.redplanet.tv`.
- Private uploads, producer/editor review, approved visibility and Supabase RLS remain the publishing boundary.
- Demo channel URLs, made-up signal percentages, demo ticker headlines, fake chat and the old static track catalogue must not be reintroduced as live content.

## Current portal integration update (2026-12-04)

The current feature branch now incorporates the original broadcast design language without reverting the original prototype's fake live data:

- `components/tv/RNNBroadcastHeader.tsx` provides the RedPlanet.TV masthead, News / Channels / Schedule / About navigation, Mars 2285 identity, an Earth UTC relay clock, a procedural Mars/orbital visual adapted from the original `Mars3DHero` idea, and a restrained CRT scanline overlay.
- `app/tv/page.tsx` uses this masthead and connects each navigation item to the current TV page sections. The programme schedule is built from the published `programs` array returned by `GET /api/tv`; it is not a sample timetable.
- News stories and channel choices remain bound to the existing published TV API; approved Music catalogue items remain bound to `GET /api/tracks`.
- Audience chat is still clearly shown as not connected. No fabricated comments or viewer counts were reintroduced.
- The feature branch's Vercel build completed successfully after these changes (Next.js compilation, TypeScript, static-page generation and route compilation); the preview reported no runtime errors in the monitored window. The protected preview could not be opened through the public web fetcher, so a staff-account visual smoke test remains required.

- **Preview backend gate:** the `feature/tv-backend-connection` Vercel Preview environment currently has a branch-scoped `SUPABASE_URL` and `SUPABASE_ANON_KEY`, but no `SUPABASE_SERVICE_ROLE_KEY` entry. Therefore `/api/tv` and any admin-backed catalogue calls fail closed in this preview until the development project's own service-role key is installed as a Sensitive Preview variable scoped to this branch. Do not copy the production key into Preview or use a development key in Production.
**Production merge gate:** Vercel Production currently has `SUPABASE_SERVICE_ROLE_KEY` recorded as an explicitly empty fail-closed placeholder. The new `/api/tv` route requires that server-only key to query the TV catalogue and sign private media URLs. Do not merge this feature branch into the Vercel domain-serving `nextjs-portal-migration` branch until the production service-role secret is added securely in Vercel and a production TV API smoke test succeeds. Never place the key in source control or chat.

## Hosting boundary

The connected Vercel team exposes the `redplanet-preview` project and the `redplanet.com` / `www.redplanet.com` project domains. `redplanet.tv` is not attached to that Vercel team. The external RNN site and its host/source project have not been proven to be the same deployment. Do not alter the external DNS, replace its live deployment, or claim that the new portal preview has upgraded `redplanet.tv`. The current feature branch only provides the shared read-only APIs and the portal-side link; the external RNN frontend must be updated on the hosting project that actually owns it.
