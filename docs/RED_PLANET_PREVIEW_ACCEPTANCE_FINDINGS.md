# RED PLANET Preview Acceptance — Engineering Findings

**Date:** 2026-12-05  
**Branch:** `feat/red-planet-main-platform-consolidation`  
**Purpose:** Snapshot of checks completed during the technical foundation sprint. This is not a production acceptance certificate.

## 1. Deployment and route smoke tests

Vercel preview deployment for the platform consolidation branch reached READY. HTTP fetch smoke checks returned 200 for:

- `/`
- `/tv`
- `/growth`
- `/growth/connections`
- `/music`
- `/academy`
- `/account`
- `/trading`
- `/api/tv`
- `/api/account/session`

The unauthenticated account session endpoint returned `{"authenticated":false}`, which is the expected anonymous state.

These checks prove server response and route availability only. They do not prove successful browser interactions, account sign-in, uploads, streaming, publishing, payment, or AI completion.

## 2. Responsive review

The homepage includes a mobile breakpoint at 820px, responsive typography and a horizontally scrollable navigation row. The portal uses responsive Tailwind layouts including `sm`, `md`, `lg` and `xl` breakpoints.

A true visual test at mobile and desktop viewport sizes, including menu interaction, keyboard navigation, touch targets, overflow and media playback, remains outstanding. The available preview fetch verified HTML responses but did not run a graphical browser session. Do not mark mobile/desktop acceptance complete until a real browser/device test is recorded.

## 3. Music findings

- Modern authenticated artist submission endpoints exist at `/api/music/submissions` and `/api/music/submissions/upload-url`.
- The signed upload endpoint uses the caller's Supabase JWT and the private `rp-music-private` bucket; the code comments and design rely on Storage RLS to restrict upload to the user's own folder.
- Published music delivery reads the public catalogue view and signs approved media delivery paths.
- A separate legacy `/api/upload` and `/admin/upload` path remains. It uses an admin password cookie and Vercel Blob public objects/manifest when configured; it is not the same workflow as the private artist submission path.
- The legacy public uploader is disabled in production if persistent Blob storage is not configured. The modern artist upload path needs a signed-in account and configured Supabase storage.

Required acceptance: real artist sign-in, upload a harmless test track to development, verify private object visibility, review/publish as an authorized reviewer, verify signed playback, test failed/oversize/wrong-type upload and confirm no private object is publicly readable.

## 4. TV findings

- `/tv` and read-only `/api/tv` respond successfully.
- The preview API currently returns zero published channels, programs and articles.
- `/api/tv` reads published catalogue rows and signs approved assets from the private `rp-tv-media` bucket when server-side Supabase admin configuration is available.
- The inspected app route inventory does not yet show a dedicated Next.js TV newsroom/admin page or a TV upload API route.
- TV migrations are recorded in development, including editorial and streaming foundations; this is not proof of working upload, transcoding, Mux broadcast or published content.

Required acceptance: implement protected newsroom route and upload API, verify role policy, media object lifecycle, editorial transitions, signed playback and provider webhook. Seed only approved test content in a dedicated test environment; do not add fake channels to persistent shared development data.

## 5. Accounts and portal

- The persistent session route uses HttpOnly access and refresh cookies and refresh-token rotation.
- Anonymous session endpoint correctly reports unauthenticated state.
- The Academy page is currently a learning-path overview and links to the preserved legacy Team OS. It is not yet the full individual workspace/department dashboard described in the portal architecture.
- The proposed internal portal requires reconciliation with existing profile, task, training-material and AI knowledge tables before adding migrations.
- Verify signup, email verification, recovery, persistent login, logout, role access and MFA before release.

## 6. Marketing / Growth

- `/growth` and `/growth/connections` respond successfully.
- The connections page displays provider availability, authenticated account connections and a content approval queue.
- Its UI explicitly says provider publishing and inbox sync are disabled until credentials, permissions and workers are configured.
- Do not advertise social publishing as live until official OAuth, scoped token storage, disconnect/revoke, provider approval and end-to-end publish callback tests pass.

## 7. AI, membership, finance and trading

- AI Teacher Edge Function is active in development, and AI/knowledge foundations exist. End-to-end provider configuration, source quality, evaluation and department-level access tests remain.
- Membership/payment code and refund ledger foundations exist; production merchant approval, recurring billing and full settlement reconciliation are not verified.
- A dedicated finance infrastructure proposal is recorded separately; no bank/payroll API is connected by this sprint.
- `/trading` explicitly shows bridge-not-connected setup state and no simulated balances. Python/MT5 execution remains separate and should stay read-only until the authenticated bridge and risk controls are independently verified.

## 8. CI and preview

Vercel preview deployment reached READY and the route smoke checks passed. The repository's GitHub Actions workflow is configured for lint, typecheck, build and dependency audit; no completed GitHub Actions run was returned for this branch at the time of this report. Therefore do not claim the complete CI suite passed.

## 9. Release blockers

1. Dedicated TV newsroom/admin upload/publish workflow and real approved content test.
2. Actual mobile and desktop graphical acceptance test.
3. End-to-end persistent account test with test account, verification and recovery.
4. Music private upload/review/publish/playback test.
5. AI Teacher + knowledge access/evaluation test.
6. Marketing provider OAuth and publish test or clear setup-required product state.
7. Finance provider decision and read-only reconciliation prototype.
8. Confirm all required environment variables exist on candidate branch without disclosing values.
9. Backup/restore test for database and media objects.
10. Passing CI on exact release commit.
11. Owner's explicit release approval before production branch/domain cutover.

## 10. Safety

No production deployment, production DNS/domain change, production migration, production data mutation, provider credential rotation or trading action was performed in this sprint.
