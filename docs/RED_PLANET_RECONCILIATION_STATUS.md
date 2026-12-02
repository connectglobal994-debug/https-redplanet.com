# RED PLANET Unified Platform — Reconciliation Status

**Updated:** 2026-12-02  
**Repository:** `connectglobal994-debug/https-redplanet.com`  
**Working branch:** `integration/red-planet-platform-reconciled`  
**Current application commit before this status note:** `0fbf3c6b6d4a0145e30f828d574563e4cc2fde63`

## 1. Source reconciliation

The static `main` branch is not the complete unified application. The expanded Next.js application and its feature work were on `feature/research-workspace-foundation`; later migration, project-reference, navigation and dependency fixes were on `fix/unified-platform-migration`.

A direct merge of those branches conflicted. To avoid changing either source branch or `main`, a separate integration branch was created from the feature-complete branch and the seven reviewed later-branch file corrections were applied as a single commit. The lockfile was then synchronized with the `cross-spawn` 7.1.2 security override.

The original `main`, `feature/research-workspace-foundation` and `fix/unified-platform-migration` branches were not modified. No production deployment or database migration was performed.

## 2. Verified source inventory

At the reconciliation commit, the repository tree contained:

- 253 tracked tree entries
- 23 Next.js page routes
- 22 API routes before the new trading workspace route; 23 after it
- 9 Supabase Edge Functions
- 31 Supabase SQL migrations
- Original static HTML workspaces retained under `public/` and linked from the Next.js homepage/navigation

The 31 migrations include the jobs platform, candidate careers, AI knowledge and unified platform foundation migrations dated 2026-11-22.

## 3. Changes saved on the integration branch

1. Reconciled homepage and navigation to expose the retained original music studios, WIN office, deblaq office, Team OS, People/KPIs, payments, trading and account workspaces.
2. Aligned `supabase/config.toml` and `public/supabase-config.js` to the same Supabase project reference: `jizyoxviuaegmihezaih`.
3. Corrected the unified-platform migration's dependency-order comment, repaired the `can_edit_research_project` SQL dollar-quote delimiter, and added explicit authenticated grants for research tables.
4. Added the `cross-spawn` 7.1.2 override and synchronized `package-lock.json` using npm registry metadata so clean installs are reproducible.
5. Updated CI so pull requests are validated and the workflow can be manually dispatched.
6. Added `app/api/trading/workspace/route.ts`: authenticated GET/PUT for each user's risk preferences, with demo-only environment, bot disabled, server-side user identity, validation and no broker execution. It intentionally does not claim a broker or bot is connected.

## 4. Validation evidence

The GitHub Actions run for application commit `0fbf3c6b6d4a0145e30f828d574563e4cc2fde63` completed successfully:

- `npm ci`: passed
- ESLint: passed
- TypeScript type check: passed
- Next.js production build: passed
- `npm audit --audit-level=high`: passed

A static source scan also confirmed:

- The two Supabase project-reference files agree.
- All 31 migration files are present.
- All 31 migration files have balanced `$$` SQL function delimiters.
- The jobs, candidate, AI knowledge and unified-platform migrations are present.

These checks validate source/build integrity only. They do not prove that the Supabase migrations have been applied, that Edge Functions are deployed, or that external providers are connected.

## 5. Production blockers — do not mark complete

- Confirm the Supabase project in the dashboard and inspect its migration ledger before applying any migration.
- Apply migrations only to a confirmed development/staging project after backup and review; do not run production `db push` from this branch yet.
- Deploy and test Edge Functions individually with real server-side secrets and normal/admin test accounts.
- Complete server-side role grants, tenant isolation and RLS tests using separate accounts.
- Build and verify the RED PLANET BOT service contract, authenticated backend bridge, MT5 terminal isolation, execution reconciliation, risk controls and emergency stop. The new trading API stores demo preferences only; it does not execute trades.
- Configure and verify official OAuth/business API apps for each social provider; the platform catalog is not proof of connection or publishing capability.
- Verify music rights, object storage, playback delivery, upload moderation, royalties and artist ownership records before public streaming launch.
- Verify payment provider credentials, webhook signatures, idempotency and refunds in provider sandboxes.
- Configure a staging deployment, acceptance tests, monitoring, backups and rollback before production.

## 6. Engineering rules

- Keep `main` and production untouched until an approved pull request and release plan exist.
- Never expose service-role keys, broker credentials or provider tokens to browser code.
- Never present demo/simulated trading, social publishing, streaming, AI, or news as live without provider evidence.
- Do not apply Supabase migrations until project identity, migration order, backup and rollback are verified.
- Preserve existing static workspaces until their Next.js equivalents are verified and accepted.
- Record every new integration with owner, permission scope, test evidence, failure handling and rollback.
