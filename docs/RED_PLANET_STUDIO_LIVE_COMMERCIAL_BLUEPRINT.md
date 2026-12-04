# RED PLANET — Studio, Live Media, Integrations & Commercial Platform Blueprint

**Status:** Proposed implementation specification, prepared 4 December 2026. This document does not claim that any feature described below is implemented, connected, approved by a provider, or deployed.
**Repository:** `connectglobal994-debug/https-redplanet.com`
**Base:** `feature/tv-backend-connection` (draft PR #21; not production)
**Product rule:** One unified Red Planet platform, not two disconnected products.

## 1. Product and experience decision

Red Planet should be one coherent commercial platform with one identity, navigation system, account model, analytics layer and backend. The cinematic red/black brand from the supplied RED PLANET poster should inform the global visual system. The supplied REDPLANET.TV screen should inform the TV/studio experience: strong visual hierarchy, simple navigation, featured content, named characters, themed rooms, music, community and a persistent player.

Use the main platform at `redplanet.com` with product routes such as:

- `/` — commercial home, current initiatives, featured content and clear calls to action.
- `/tv` — live, scheduled and on-demand TV.
- `/studio` — creator workspace and virtual-persona experience.
- `/music` — approved Red Planet and artist catalogue.
- `/community` — groups, discussion and events.
- `/connect` — authorized social and messaging connections.
- `/jobs` — jobs, employer services and applications.
- `/academy` — training and AI Teacher.
- `/research` — research projects and evidence.
- `/business` — partnerships, services, commercial plans and enquiries.
- `/account` — identity, membership, privacy and security.
- `/admin` — role-protected operations, editorial, finance and moderation.

A distinct `redplanet.tv` hostname can later route to the same TV experience only after domain control, hosting ownership and DNS have been verified. Do not create a duplicate identity database or an independently maintained copy of the application. The connected Vercel team currently exposes `redplanet.com`; the externally hosted `redplanet.tv` site is not proven to be managed by that team.

### UI requirements

- Responsive layouts for mobile, tablet and desktop; mobile must be a first-class layout, not a compressed desktop page.
- Keep the top-level navigation short. Put specialist tools under Studio, Connect, Business or Admin instead of showing every department in the main navbar.
- Use labelled cards, search/filter, simple create flows, clear empty states and accessible keyboard/focus behaviour.
- Distinguish real live data from a planned feature, empty catalogue, disconnected integration or demonstration.
- Every clickable control must lead to a working route or action. No fake viewer counts, made-up comments, sample streams presented as live, simulated payment success, or decorative controls that imply an operation occurred.
- Use character art and media only when the asset has valid usage/likeness rights and an approved content status.

## 2. Current technical baseline (verified against the connected repository and services)

The release candidate is a Next.js 16 / React 19 / TypeScript application using Vercel and Supabase. Supabase Auth, Postgres, RLS, Storage and Edge Functions form the current application backend.

The current release boundaries are important:

- Vercel production for `redplanet.com` is currently associated with `nextjs-portal-migration`.
- `feature/tv-backend-connection` is a newer preview branch and draft PR #21, not the public release.
- Draft PR #21 contains a read-only published-content `GET /api/tv` API and signed delivery of approved private TV assets. It deliberately removes fake sample channels, viewer counts and local-only chat.
- The live TV catalogue and social connections are empty in production at the time of this assessment. The presence of tables, API routes or deployed functions is not proof of a complete user journey.
- The TV read API is not a live broadcast control plane: it does not create streams, generate/rotate stream keys, accept ingest callbacks, monitor encoder health or provide real-time moderated chat.
- The current AI page is the general AI workspace / AI Teacher experience. A user-facing named virtual-character creator for women and men is a separate product scope and has not been implemented in the audited branch.
- Platform catalogue entries for TikTok and WhatsApp Business are not connected accounts. A queue record awaiting approval is not a successfully published post.
- Existing PayPal and Flutterwave functions are not evidence of verified checkout, settlement, refund or entitlement journeys.

Before any production migration or promotion, reconcile migration-source drift, environment-specific Supabase configuration, server-only secrets, production administrator roles and signed-media API smoke tests. Do not reuse development credentials in production.

## 3. TV and live broadcast architecture

### 3.1 Product areas

**Viewer experience**
- Live now, upcoming schedule, channel directory and on-demand library.
- Programme pages with title, host, category, description, artwork, subtitles/captions and replay where permitted.
- Responsive HLS playback with accessible controls and a clear offline/ended state.
- Live chat only after identity, moderation, retention and abuse controls are in place.

**Creator / producer studio**
- Create and edit a channel and programme.
- Upload a private video, artwork, audio or subtitle asset.
- Attach approved assets to a programme.
- Submit for editorial/rights review, schedule, publish, unpublish and request takedown.
- Create a live event, obtain encoder instructions, run a private rehearsal, start and stop the event, and review recording status.
- Show stream-health telemetry only when returned by the provider.

**Broadcast control room**
- List upcoming, rehearsing, live, ended and failed sessions.
- Server-side provider integration and role-protected stream lifecycle actions.
- Ingest status, playback availability, recording status, provider webhook history and operational alerts.
- Role-gated controls for TV producers, editors, moderators and administrators.

**Audience / community**
- Moderated real-time chat, reporting, slow mode, block/mute, rate limits and moderator actions.
- No direct public database writes for privileged or provider-owned stream state.
- Viewer and engagement statistics only from authenticated provider analytics or real application event counts.

### 3.2 Streaming provider decision

Run a small cost-controlled proof of concept before vendor selection. Mux Live is a strong first candidate for the first Red Planet broadcast pilot because it offers managed RTMP ingest, live encoding, playback and API-managed live assets. Mux currently lists 1080p live input at USD 0.03125 per minute for its first 5,000 Plus-quality input minutes; a two-hour input would therefore be about USD 3.75 before storage, delivery outside free allowances, add-ons, taxes or other usage. Its first 100,000 delivered minutes per month are listed as free. Re-check provider pricing before committing.

The architecture should remain provider-neutral:

1. An authorized producer creates an event in Red Planet.
2. A trusted server creates the provider live-stream asset and stores only provider identifiers and secret references.
3. The producer uses OBS or another authorized encoder with RTMP/RTMPS ingest details. Stream keys are shown only to authorized producers and are never written to browser-visible code, logs, public tables or source control.
4. Signed provider webhooks update stream state after signature verification and idempotency checks.
5. The playback page displays the provider's authorized HLS playback URL, with access policy based on the event entitlement.
6. Provider completion events record the replay asset and make it available to editorial review before publication.
7. Failures trigger retryable jobs, alerts and a safe viewer-facing unavailable state.

Mux, Amazon IVS and native YouTube Live integration should be compared on latency, moderation/chat, multi-destination simulcast, regional playback cost, recording, provider access and operations. Do not assume that a generic social-posting permission includes live-video permission. YouTube Live uses separate broadcast and stream resources which must be authorized and bound.

### 3.3 Backend data model — extend existing TV structures, do not duplicate them

Existing `tv_channels`, `tv_programs`, `tv_articles`, `media_assets` and private `rp-tv-media` storage are the starting point. The exact current schema and RLS must be reviewed before adding columns or tables.

Proposed additions where equivalent fields do not already exist:

- `tv_live_sessions`: channel/programme, provider, provider asset ID, playback policy, scheduled and actual start/end, creator, lifecycle state, recording state and non-secret provider metadata.
- `tv_provider_events`: provider event ID, signature-verification result, received timestamp, event type, processed timestamp and safe error code. Unique provider/event ID for webhook idempotency.
- `tv_chat_rooms`: session/channel link, lifecycle and moderation configuration.
- `tv_chat_messages`: room, authenticated author, message body, moderation state, timestamps and moderation references.
- `tv_chat_moderation_actions`: moderator, target user/message, action, reason and audit timestamp.

Security:
- RLS enabled on every exposed table.
- Public/anonymous access is limited to published channel/programme metadata and approved public media.
- Only authorized TV producers/admins can create or control broadcasts.
- Only authorized members can send chat; moderators can hide/remove content and restrict participants.
- Provider secrets, RTMP stream keys and service credentials stay in server-side secret management. Store a secret reference or provider asset ID, never the secret itself, in Postgres.
- Verify webhook signatures, timestamps and replay protection; deduplicate provider event IDs.
- Add per-user and per-IP chat limits, text length limits, report flows and append-only audit events.

### 3.4 Initial live-broadcast acceptance tests

- Producer can create an event; ordinary member cannot.
- A rehearsal stream is not public.
- A valid provider webhook changes state once; a duplicate event does not duplicate records or send repeated notifications.
- Invalid signatures are rejected and logged without exposing request secrets.
- A working OBS/encoder session appears on the public player only when event policy permits.
- Ending a stream records actual end and replay status; it does not automatically publish an unreviewed recording.
- Failed ingest, provider outage and expired playback URLs show accurate empty/error states.
- Viewer chat is authenticated, moderated, rate-limited and isolated to the correct room.

## 4. Virtual character studio — new member product

The virtual-character experience is separate from the general AI Teacher. It should provide two clear entry routes, **Create a Woman** and **Create a Man**, and permit an account holder to name each fictional character. The supplied reference gives example character labels such as Luna, Nova, Zara, Kai, Venus, Jay and Maya; these can inspire a starter gallery only after the team approves the actual character assets and identities.

### 4.1 Member flow

1. Select the female or male presentation option.
2. Choose or create a fictional character name.
3. Customize approved avatar appearance, voice option, language, personality traits, interests and conversation style.
4. Preview the character and see a clear AI-generated-character disclosure.
5. Save as private, share with selected people or publish to the approved public gallery.
6. Start a private AI conversation or enter a permitted themed room.
7. Manage chat history, memory, privacy, usage and deletion from the account settings.

Each character requires a distinct profile and persistent identifier. A display name must not be treated as proof of a real person's identity. Do not permit deceptive impersonation, non-consensual likeness or voice cloning.

### 4.2 Proposed data model — new schema after product/schema review

- `studio_personas`: owner, public name, presentation category, fictional character disclosure, description, avatar asset, visibility, age/content rating, current version and lifecycle state.
- `studio_persona_versions`: versioned personality definition, system prompt reference, permitted provider/model, voice configuration reference, safety policy version and publication timestamp.
- `studio_rooms`: room template, title, content rating, access policy and status.
- `studio_sessions`: user, persona version, room, start/end, consent state and session status.
- `studio_messages`: session, speaker, content, moderation state, AI/provider metadata, timestamps and deletion/retention status.
- `studio_usage_ledger`: user, session, provider/model, metered units, estimated provider cost, billable units and idempotency key.
- `studio_persona_assets`: private asset reference, type, rights/consent status and moderation state.

Existing `studios` and `studio_members` represent the current creator/studio approval foundation; do not assume these tables already provide virtual persona functionality. Reuse or extend only after inspecting their actual schema.

### 4.3 AI orchestration

- Use a server-side model adapter so the studio can change providers without changing the client interface.
- The client sends a session ID and the new user turn; the server validates ownership, account entitlement, age/content policy, usage limits and rate limits.
- Load only the selected persona version and the current user's permitted conversation history.
- Apply input/output moderation; do not retrieve another user's memory or private chats.
- Record usage and cost by provider/model with a hard configurable budget.
- Provide graceful provider-unavailable states and do not label static replies or retrieval excerpts as generated AI.
- Require explicit opt-in before retaining long-term conversational memory; provide review, reset and deletion controls.
- Add age-gating and content-rating boundaries before releasing any mature-themed room. The first release should use a conservative general-audience experience.

### 4.4 Persona acceptance tests

- Female and male presentation routes each create and load a named fictional persona.
- A character owner can edit, archive and delete their own character; another member cannot.
- Private characters are not visible to the public catalogue.
- A session cannot load another user's messages or saved memory.
- Provider keys never reach the client; usage and budgets are enforced server-side.
- AI outage, quota exhaustion and moderation rejection are handled honestly.
- Age/content restrictions are enforced on the server, not just hidden in the UI.
- Character names, prompts, voice and artwork have version and rights controls.

## 5. Social and messaging integrations

The existing catalogue of 15 platforms and the current social connection/publishing tables should be treated as a connector registry and approval queue, not as proof of integrations. Extend them after reviewing the exact schema.

### Priority order

1. **WhatsApp Business Platform / Cloud API:** customer support, business notifications and approved template messaging from a Red Planet business number. It is not personal WhatsApp automation. Build Meta app setup, business phone registration, approved templates, user opt-in, webhook verification, message status handling, opt-out and revocation.
2. **TikTok Content Posting API:** user-authorized content publishing under the correct TikTok scope and explicit creator consent. The app must satisfy TikTok's Direct Post requirements and audit process; unaudited clients have restricted private-viewing behaviour. Do not present TikTok live streaming as part of the ordinary video-posting API.
3. **YouTube:** channel authorization, upload and analytics scopes as approved; a separate YouTube Live API path for scheduled live broadcasts.
4. Later: Instagram, Facebook Pages, X, LinkedIn, Telegram, Discord and other platforms according to app approval, supported scopes and business value.

### Connector backend requirements

- One provider adapter contract: authorize, callback, refresh, list accounts, publish, inspect status, receive webhook, revoke.
- OAuth state validation, PKCE where supported, strict redirect allowlists and CSRF protection.
- Encrypted refresh/access token storage; never return provider tokens to the browser.
- Per-account ownership, scopes and tenant boundaries.
- Verified webhooks, idempotent event ingestion, retryable publish workers, rate limits and dead-letter handling.
- Draft -> approval -> scheduled -> publishing -> published/failed/retry state machine.
- Audit log for who connected, approved, published, revoked or retried.
- Account disconnect, provider token revocation and data deletion.
- No credential scraping, password collection or unattended mass messaging.

### Social acceptance tests

- A user can connect only their own provider account using official OAuth.
- Invalid OAuth state and invalid webhook signatures are rejected.
- A disconnected account cannot publish; tokens cannot be read by another user.
- Approval is required where configured; retries are idempotent.
- Provider errors/rate limits produce retry/backoff or human review, not false success.
- User opt-out, provider revocation and account deletion work.

## 6. Commercial platform and RED PLANET // CAPITAL ENGINE

The website should support transparent commercial activity without presenting projected revenue as actual receipts. Candidate revenue lines include:

- memberships and creator/label workspaces;
- clearly defined artist production, review and media services;
- AI usage plans or metered credits;
- sponsored TV segments and clearly labelled advertising;
- studio production and creator tools;
- employer/recruitment services and paid listings, where lawful and disclosed;
- business research, bookkeeping and operational support services;
- partnership and sponsorship agreements.

Before each product is priced, record the exact deliverable, target customer, delivery cost, provider costs, support requirement, payment fees, taxes, refund exposure and expected gross margin. Use free, pilot and paid tiers only where the underlying entitlement is enforceable.

The Capital Engine operating dashboard should distinguish:
- cash actually received and available;
- invoiced or contractually receivable amounts;
- payment-provider pending balances;
- approved but unpaid payables;
- credit facilities and debt;
- forecast and unconfirmed opportunities.

Core measures: revenue, gross margin, operating costs, contribution margin, cash flow, capital requirement, payback time, risk and scalability. Forecast conservative, moderate and ambitious scenarios with explicit assumptions. Every payout, refund, credit or price change needs role-based approval and immutable audit history.

## 7. Payments — hard release gate

Existing PayPal and Flutterwave functions are infrastructure only. The owner must provide written requirements before payment UI or checkout behaviour is finalized:
- what is being sold and the exact deliverable;
- one-off, recurring or metered model;
- price, display currency, settlement currency and supported customer countries;
- merchant account ownership and approved providers;
- subscription renewal, cancellation, refund, tax and dispute rules;
- customer support and receipt requirements.

After those decisions, configure provider sandbox credentials and test:
- success, decline, abandonment, timeout and retry;
- signature verification;
- amount/currency/order matching;
- duplicate and out-of-order webhook events;
- refund, partial refund, cancellation and entitlement revocation;
- reconciliation against the provider's sandbox records.

Do not trigger live-money transactions or enable production checkout until the owner approves the sandbox results and launch conditions in writing.

## 8. Technical operations and automation

Use one shared job/event pattern for background work: persist intent, validate permissions, enqueue, execute idempotently, capture result/error, retry with backoff, and expose status to an authorized operator. Separate provider events from business events and maintain an audit trail.

Initial five internal automation candidates:
1. social content calendar, approvals and publishing-status reconciliation;
2. TV programme scheduling, media review and post-broadcast replay workflow;
3. job intake, qualification, candidate assessments and interview scheduling;
4. bookkeeping intake, invoice/receipt extraction and weekly cash-flow reporting with human approval;
5. AI support/knowledge triage with source citations and escalation to a staff owner.

No workflow should autonomously approve payments, sign commitments, change trading risk, modify production infrastructure or send consequential external communications without explicit authorization.

## 9. Testing and release gates

### Code quality
- locked dependency installation;
- lint, TypeScript, production build;
- dependency vulnerability audit;
- unit tests for core services, schema validation and provider adapters.

### Database and access
- migration source parity before any remote push;
- migration forward/recovery plan and verified backup;
- RLS tests as anonymous, ordinary member, artist, producer, moderator, finance operator and administrator;
- cross-account and cross-tenant denial tests;
- service-role never in browser bundle;
- role assignment and MFA flows for privileged users.

### End-to-end user journeys
- signup, verification, login, reset, logout and session expiry;
- mobile and desktop navigation, account, music, TV, studio and jobs flows;
- media upload, moderation, publication, signed playback and takedown;
- live rehearsal, ingest, webhook, playback and chat moderation;
- create a female/male named persona, converse, manage history, delete memory;
- OAuth connect, approve post, publish, status callback, revoke account;
- payment provider sandbox lifecycle, refunds and idempotent webhook handling.

### Viewports and quality
- desktop widths such as 1280px and 1440px;
- mobile widths such as 375px, 390px and 430px;
- tablet layout;
- keyboard navigation, semantic labels, contrast, reduced motion and screen-reader basics;
- slow network, offline, API timeout and provider outage states;
- no console errors, broken routes, overlapping controls, horizontal overflow or false success indicators.

A successful build is necessary but not sufficient. Every journey must produce recorded test evidence and pass its acceptance criteria.

### Release sequence

**Gate A — Stabilise the release**
- use the correct environment-specific Supabase browser configuration;
- reconcile migration source files with the live migration ledger;
- set server secrets through Vercel's encrypted environment settings;
- establish a real production administrator and required roles;
- smoke-test published TV and music APIs;
- resolve high-priority auth/RLS advisories.

**Gate B — TV MVP**
- complete producer CMS and approved media workflow;
- connect one managed streaming provider in a sandbox/development project;
- run a private rehearsal and one authorized live test;
- add moderated chat only when its access and safety tests pass.

**Gate C — Studio personas MVP**
- release named female/male fictional persona creation, private sessions, usage limits and privacy controls;
- test isolation, moderation, memory deletion and provider fallback.

**Gate D — Platform connectors**
- connect one WhatsApp Business number and one TikTok creator account through official authorization;
- test approved messaging/publishing, callbacks, revocation and idempotency;
- add further services only after each connector passes the same gates.

**Gate E — Commercial launch**
- finish owner-approved pricing, terms, privacy, refunds and tax review;
- pass payment sandbox tests;
- verify backups, restore, alerts, incident response and operating ownership;
- obtain an explicit owner approval before production payment activation or any externally visible launch.

## 10. Technical hiring plan

Screen three distinct competencies rather than hiring three generalists with overlapping claims:

1. **Full-stack/backend engineer:** Next.js, React, TypeScript, Supabase/Postgres, RLS, secure API routes, Vercel and release testing.
2. **AI engineer:** Python/FastAPI, provider adapters, RAG with cited sources, evals, moderation, usage/cost limits and production deployment.
3. **Automation/integrations engineer:** n8n or equivalent, OAuth, webhooks, queue workers, retries/idempotency, WhatsApp Business and social platform APIs.

### Three-day paid trial

- Day 1: explain an existing Red Planet feature, identify a concrete defect/gap, write a short implementation plan and threat model.
- Day 2: implement a scoped change in a sandbox/feature branch, add tests and demonstrate safe handling of secrets, RLS and provider errors.
- Day 3: finish the change, open a reviewable pull request, write setup/rollback notes and demonstrate the working flow.

Score each candidate: architecture 20%, implementation quality 25%, security/privacy 20%, tests 15%, documentation 10%, communication/ownership 10%. No production access, customer data, live secrets or payment credentials during the trial.

The proposed USD 500/week ongoing compensation must be clarified as **per engineer or total across the three** and as a defined weekly hour commitment. Publicly advertised profiles and rates are screening evidence only; identity, availability, references, code ownership and practical competence still require direct verification. Use a written contractor agreement covering paid trial hours, deliverables, IP assignment, confidentiality, access termination and payment terms.

## 11. Definition of done

Red Planet is commercially ready only when the live product is the one codebase and identity described here; each feature is backed by working APIs and role-tested data access; all user journeys have evidence; provider accounts are authorized; production/payment gates are approved; finance reporting distinguishes real cash from forecasts; and monitoring, backup/restore, incident ownership and support are operational.

**This blueprint is an implementation specification. It does not claim that live streaming, virtual personas, social publishing, payments or commercial subscriptions are currently live.**
