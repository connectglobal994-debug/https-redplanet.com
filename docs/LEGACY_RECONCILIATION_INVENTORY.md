# RED PLANET Legacy Reconciliation Inventory

**Working branch:** `integration/red-planet-legacy-unification`  
**Base:** `integration/red-planet-platform-reconciled`  
**Legacy source:** `red-planet-upgrade`  
**Status:** Inventory started; no legacy application files merged or overwritten yet.

## Purpose

Continue the original Red Planet website as one unified platform. Preserve the legacy branch and the upgraded application branch. Reuse legacy content, design, assets and working behaviour where appropriate, while keeping the upgraded Next.js application as the application foundation.

## Branch protection and starting point

A dedicated integration branch was created from `integration/red-planet-platform-reconciled`. The original `red-planet-upgrade`, `main`, and the upgraded source branches were not modified by this operation.

## Git comparison

A GitHub compare of `integration/red-planet-platform-reconciled...red-planet-upgrade` reports:
- Status: diverged
- Legacy branch: 12 commits ahead of the comparison base
- Legacy branch: 242 commits behind the comparison base
- Seven changed paths reported in this comparison

This is a branch-level comparison, not proof that every old feature is missing. File content and application behaviour must be inspected before migration decisions.

## Legacy paths requiring review

| Legacy path | Comparison status | Planned treatment |
|---|---|---|
| `CRYPTO-BOT-REVIEW.md` | Added on legacy branch | Preserve as a reference; keep bot execution separate from website |
| `PLATFORM-ROADMAP.md` | Added on legacy branch | Reconcile with the current master roadmap; retain historical decisions |
| `home.html` | Modified | Compare content, links and form behaviour with current routes |
| `index.html` | Modified | Extract useful content, identity and sections into the Next.js homepage; avoid competing root routes |
| `recovered-style-css-script.js` | Added | Inspect recovered behaviour and selectively port safe, still-used functionality |
| `script.js` | Modified | Compare event handlers, navigation and forms; port only behaviour that remains needed |
| `style.css` | Modified | Map design tokens/components and preserve distinctive legacy styling without conflicting global CSS |

## Known preservation rules

1. Keep the original legacy branch unchanged as a recoverable source.
2. Keep the upgraded application as the foundation for shared routing, authentication, APIs and data.
3. Do not blindly copy old HTML, CSS or JavaScript over Next.js routes or shared application files.
4. Do not move secrets, credentials, obsolete endpoints or insecure client-side admin logic.
5. Preserve original media/assets and content where licensing and provenance are clear.
6. Connect forms and workflows to real authenticated APIs; do not leave success messages on placeholder handlers.
7. Keep trading and broker execution isolated from the public website.
8. No production deployment or database migration is part of this reconciliation branch setup.

## Next inspection sequence

1. Read the full legacy versions of the seven changed paths and their current equivalents.
2. Inventory all legacy-only files and media assets, not just changed files.
3. Map each legacy feature to a current Next.js route, API route, database table or missing implementation.
4. Classify each item as preserve unchanged, port, adapt, replace, archive, or reject for security/obsolescence.
5. Implement one feature group at a time on this branch and run lint, typecheck, build and relevant tests.
6. Review a pull request before any production promotion.

## Current completion state

- [x] Dedicated integration branch created from the reconciled upgraded application.
- [x] Git comparison recorded.
- [ ] Full legacy file and asset inventory.
- [ ] Feature-to-route/API/database mapping.
- [ ] Selective migration and tests.
- [ ] Review and approval before deployment.


## Production domain and entry-point findings (2026-12-04)

Vercel project inspection found:
- Project: `redplanet-preview` (Next.js), linked to this repository.
- `redplanet.com` is verified and configured as a 308 redirect to `www.redplanet.com`.
- `www.redplanet.com` is verified but has `gitBranch = nextjs-portal-migration`, which binds the custom domain to a branch deployment rather than leaving it on the normal production target.
- The most recent deployment carrying the `www.redplanet.com` alias was a READY deployment with `target = null` (preview), commit `4fdc933142f76ed1eb461eb9a548c8e7a925868b`.
- The prior production deployment is READY on `nextjs-portal-migration`, commit `daf055aa7544890f6aeac93548fb0f36c78713a7`, and carries the apex alias. The apex redirects onward to www.
- This is a concrete domain-routing inconsistency: apex redirects to www, while www is pinned to a branch-specific deployment. The project/domain setup must be normalized so both public hostnames resolve to the intended tested production deployment.
- Do not alter DNS records: Vercel reports both project domains verified. The correction is at Vercel project-domain/production alias configuration, not an assumed DNS failure.

## Existing homepage and feature reconciliation

- The current Next.js `app/page.tsx` already includes the original homepage's main content areas and cards, plus newer portal sections. It links to Music, Listen, Red Planet TV, AI, Collaborations, Team OS, People & KPIs, Trading, Accounts and original workspaces.
- `app/tv/page.tsx` is present as the Red Planet TV route.
- The original static `main:index.html` is a separate static implementation with navigation to music, listen, AI, TV/news, collaborations, trading, plans, people/KPIs, Team OS and account. The original static `main:home.html` redirects to `index.html`.
- The `red-planet-upgrade` branch is a separate recruitment/system-architecture landing page, not the same homepage as `main:index.html`. Its `home.html` is a system-access page with recruitment form, and the form explicitly reports that it is not connected to a server.
- The Next.js homepage is therefore the intended consolidation point; do not replace it with the older recruitment-only page. Preserve useful recruitment content as a connected application route rather than as the public homepage.
- The original `main` homepage content is represented in the Next.js homepage's `originalHomeCards` and `originalWorkspaces`; verify route targets and page content before declaring each workspace complete.

## WIN Instagram label correction

The latest five commits from `nextjs-portal-migration` were merged into this integration branch through PR #16. This carries forward the WIN Instagram account label/link correction (`@wwwinana`, `https://www.instagram.com/wwwinana/`) in the social-links registry and changes the Social Connections UI display label from “African Motivation” to “WIN” for that same Instagram account. No provider OAuth connection or publishing permission is implied by a display-label correction.

## Domain release gate

Before production promotion:
1. Complete the integration preview build.
2. Test the homepage, TV route, Music route, Team OS, account routes, and all legacy workspace links.
3. Confirm auth redirect and email confirmation flow with the real Supabase provider configuration.
4. Normalize `www.redplanet.com` so it follows the project's production deployment, not a branch-specific preview.
5. Promote only the fully tested deployment; verify both apex and www after alias assignment.


## AI Academy, AI Teacher and talent intake audit (2026-12-04)

A detailed source audit, proposed architecture, secure intake design and revised delivery roadmap are recorded in [RED PLANET AI, Academy, Talent Intake & Platform Roadmap](RED_PLANET_AI_ACADEMY_TALENT_ROADMAP.md).

Key verified gaps:
- AI Studio (`/ai`) and AI Teacher (Supabase Edge Function invoked by Team OS) are separate code paths and must remain separate products.
- Academy (`/academy`) is currently a static overview, not a complete LMS.
- AI Teacher source reads published `rp_training_materials`; deployment, secrets, migration state and runtime remain unverified.
- Team OS migration includes basic materials and course progress, but not full course/module/lesson/quiz/assignment/certificate lifecycle tables.
- AI Studio chat route checks external-AI consent but inspected code does not visibly enforce signed-in identity or per-user rate/usage limits. This is a release-blocking security review item.
- Existing `/api/upload` is an administrator music-track upload endpoint, not an applicant code upload service. It must not be reused for applicant source archives.
- `/api/jobs` exists, but inspected candidate application page/API paths were absent from this branch. Recover and reconcile the candidate feature branch and migrations before implementing the public application portal.
- “12 planets” is treated as an initial 12-learner cohort target, configurable rather than a hard-coded maximum.
- No applicant upload bucket, applicant review schema, or complete private application workflow has been verified on this branch.

No database migrations, Supabase deployments, live AI provider configuration, applicant upload handling, or production settings were changed as part of this audit.
