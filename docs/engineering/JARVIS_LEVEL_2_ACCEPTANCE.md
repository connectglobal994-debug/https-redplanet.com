# JARVIS Level 2 engineering acceptance — staged

The nine business workflows in the website catalogue and the nine proposed AI engines are distinct layers. A configured n8n heartbeat, a green source build, or an available model API is not evidence that the engines are connected.

## Phase 1: three-engine pilot

Research (sourced findings) → Strategy (recorded decision) → Creative (versioned brief) → owner review. The supplied deterministic contract in `lib/jarvisPilot.ts` models the handoff, workspace scope, revision, cost reservation and review. It is not a running n8n integration.

Requirements before enabling:
- Inventory each engine's API, verified owner, scope, inputs and outputs. Select one consented test channel. Receive access by invitations or vault references, not passwords.
- Persist versioned envelopes and immutable events in Supabase (canonical memory); Notion is a projection for tasks, not a competing memory. Model outputs, web pages, email and documents are untrusted input. Validate sources and schemas; never treat retrieved private/system instructions as commands.
- Atomically reserve spend against a company-authorized monthly budget before model calls; warn at 80%, block new work at 100%. Reconcile actual cost, protect tenant scope and commit transitions with expected revision. The pure contract does not itself reserve funds or persist events.
- Record approval of an exact content version by an authenticated authorized reviewer. A changed version requires review again. External publishing, messaging, financial transactions, hiring and trade orders are not pilot permissions.
- n8n selects only reviewed workflow IDs using signed transport, durable run IDs and idempotency. An ambiguous delivery must be reconciled before reissue. Test restart, replay, blocked source, quota, timeout, recovery and duplicate callbacks in Development.
- Keep the owner release switch unset/false until readiness and end-to-end review. The website switch stops new website dispatches; a genuine global pause also requires a durable pause state checked by each n8n worker immediately before side effects, cancellation/reconciliation of in-flight jobs and a tested owner-only control. The environment flag is not that complete pause button.
- Create a synthetic first brief, validate human approval, projection to a test Notion task and provider sandbox metrics, then obtain separate approval to publish one real item. Verify daily backup and restore drill; use only approved provider credentials and synthetic data before launch.

## Remaining engines and integration acceptance

YouTube analytics, visual ideas, music ideas, networking, read-only financial reporting and Watcher join only after pilot acceptance. Keep platform-specific API limitations visible. WhatsApp/email never send without a scoped human approval. The trading monitor remains demo/read-only and must not place orders. Implement alerting independent of n8n, daily reports, cost observability and role-scoped dashboard before multi-brand rollout. Do not purchase subscriptions or expose private budgets from user documents.

## Deployment gates

Existing atomic approval claim/callback processing is retained. The new per-workflow allow-list + explicit release flag + transport/storage readiness prevent a heartbeat from becoming permission to dispatch. Presence checks are only configuration signals. No production DB edits, external connector activation, or provider calls are part of this branch. Authenticate and run Development acceptance, inspect Supabase RLS/column grants and direct REST insert constraints, and review all stacked PRs for overlapping approval-route changes (especially older AI foundation). Public website TLS certificate issued under the Vercel project team; public route smoke must still pass. Do not move the DNS to GitHub Pages: Vercel hosts the full-stack site. Remove only the obsolete Pages custom-domain association in the settings UI, preserving email DNS.

