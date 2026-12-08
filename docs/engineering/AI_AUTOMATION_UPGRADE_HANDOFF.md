# Red Planet AI and Automation Upgrade — Engineering Handoff

## Scope

This feature branch upgrades the existing Red Planet AI and automation foundations without changing the current Production release. It is based on the existing Next.js portal, Supabase account/session model, private AI attachment bucket, AI conversation tables, workflow catalogue, n8n signed-dispatch routes and music generation gateway.

## Implemented on this branch

### AI workspace and memory
- Member workspace at `/ai/workspace` with Personal memory, Pinned chats, Library, Plugins, and Charts & saves tabs.
- Personal memory is explicitly consent-based and scoped to the signed-in member. Members choose separately whether an item may be added to future AI prompts. Sensitive-looking credentials and high-risk personal identifiers are rejected by the memory endpoint.
- Memory retrieval is opt-in per item, uses the member JWT and existing RLS, and is passed to the model as context rather than instructions.
- The global RED PLANET reference corpus remains retrieval-based (approved knowledge and training references). This is retrieval-augmented generation (RAG), not fine-tuning or automatic model-weight training.

### Multi-model AI and files
- Server-side provider routing for OpenAI Responses, Anthropic Claude and Google Gemini, with explicit provider selection and an auto route.
- OpenAI Responses is used for private image/PDF and supported document analysis. This feature does not silently fall back to a text-only model when an attachment needs multimodal analysis.
- Private uploads support TXT, Markdown, CSV, JSON, PDF, DOCX, PPTX, XLSX, HTML, XML, RTF, JPEG, PNG, WEBP and GIF with server-enforced MIME and size limits.
- For prompts that ask for current information, the OpenAI path can request hosted web search and render the returned source links.
- User chat and uploaded content are treated as untrusted input. File objects stay in the private Supabase bucket.

### AI workspace data
The Development Supabase migration adds:
- `rp_ai_user_memory`
- `rp_ai_conversation_pins`
- `rp_ai_library_items`
- `rp_ai_artifacts`
- `rp_ai_plugins`
- `rp_ai_plugin_connections`
- `rp_product_subscriptions`

The API and workspace UI support user-owned memory, pins, library index entries, plugin catalogue/connection status and saved structured chart/table artifacts. The chart builder currently stores and draws simple bar charts from structured label/value rows; it is a first chart component, not yet a full analytics suite.

### Separate AI Chat and AI Music products
- Product subscription rows are separated by `product_key = ai_chat` and `product_key = ai_music`.
- Live model chat requires a verified, active AI Chat subscription. The free approved-reference mode remains separate.
- The music generation gateway on this branch requires a separately verified AI Music subscription.
- General RED PLANET ecosystem membership does not grant AI Chat or AI Music access by implication.
- The entitlement read API reports the two products separately.

### Automation readiness
- Each known workflow integration now has a server-side readiness policy.
- The automation catalogue returns each workflow's missing integration requirements.
- Workflow enablement and administrator approval dispatch re-check readiness. An n8n webhook alone is not treated as proof that Meta, WhatsApp, Analytics, Telegram, Supabase/Vercel or trading integrations are ready.
- Existing JARVIS workflows are not changed by this branch.

## Verified in the current engineering run

- Vercel Preview builds on this branch completed a successful Next.js compile and TypeScript phase before the last finalization hardening commit; a new deployment is building for the latest commit.
- The new `/ai/workspace` route returned HTTP 200 from the previous Preview deployment.
- New Supabase workspace tables were applied to Development project `jizyoxviuaegmihezaih` only and confirmed present.
- The Development Supabase project is active/healthy. Its critical issue check returned no critical findings.
- The signed-in status endpoints correctly require an authenticated Red Planet session.
- The existing n8n Production webhook endpoint is configured in Vercel Production and the Production status endpoint reports n8n configured. This confirms transport configuration only.

## Not yet active / external dependencies

These must remain clearly marked as setup blockers until the provider owners configure and verify them:

1. **AI model provider keys:** Production currently has no `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY` configured. Live model usage and image/PDF analysis cannot operate until approved provider keys are added server-side.
2. **AI Chat / AI Music checkout:** Product entitlements and server-side gates are present, but checkout and provider webhooks for the new product subscription rows are not enabled. Approved plan prices, currencies, tax/renewal terms and payment-provider credentials are required before checkout is made available. The current checkout flag remains off.
3. **Supabase privileged key:** Production `SUPABASE_SECRET_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are empty placeholders. This blocks secure admin-only quota consumption, workflow approval/callback writes and privileged knowledge administration. Never place these secrets in browser code or chat.
4. **n8n departmental workflows:** The published CORE workflow is still a signature-only heartbeat receiver. It verifies a signed request but does not yet execute the nine departmental business workflows. The nine Supabase catalogue records remain disabled and `needs_setup`.
5. **Workflow implementation allow-list:** all nine catalogue items remain blocked until their actual n8n implementations are built, tested and explicitly included in the server-only `N8N_APPROVED_WORKFLOW_KEYS` allow-list. The published CORE heartbeat receiver is not an operational implementation of those workflows.
6. **External automation providers:** Meta/Instagram, WhatsApp, Google Analytics/Spotify, Telegram, Vercel API and Red Planet trading API credentials are not configured/verified. The portal will report the requirements per workflow and prevent unsafe activation.
7. **Third-party AI plugins:** Google Drive, Gmail, Slack, GitHub and Notion catalogue records are placeholders until OAuth apps, callback URLs, secret vault storage and consented provider scopes are implemented. Listing a plugin is not the same as connecting it.
8. **AI Music generation provider:** The backend subscription gate is in the branch, but provider secrets, job processing, audio ingestion/verification and delivery need separate end-to-end validation. The gateway intentionally does not report a provider response as a finished audio asset until ingestion completes.
9. **Media scope:** This branch adds static image and supported document analysis. Audio transcription, video understanding, real-time voice and generated video are outside this release.

## Safe rollout

1. Review the branch Preview and its authenticated member flows.
2. Run Development end-to-end tests with test user accounts and non-production provider credentials.
3. Have the payment owner approve distinct AI Chat and AI Music plans and provider/currency settings.
4. Configure missing model, Supabase admin, OAuth and departmental credentials using the appropriate server-side secret manager.
5. Build and test each n8n departmental workflow separately behind the existing approval gates.
6. Open/merge a reviewed pull request only after acceptance tests pass. Deploy the Supabase migration to Production only with an approved release plan and backup.
7. Promote to Production only after checkout/webhook, quota, memory RLS, private file, approval, dispatch and callback tests pass.

## Security boundaries
- No privileged Supabase key, provider API key, OAuth token or password is returned to the browser.
- Member-specific data is accessed through the user's session and RLS. Plugin connection records contain references/status, not credentials.
- Personal memory is per-member and opt-in for model context.
- AI chat quotas fail closed if server-side usage control is unavailable.
- Automation activation and approval dispatch fail closed when required integrations are missing.
