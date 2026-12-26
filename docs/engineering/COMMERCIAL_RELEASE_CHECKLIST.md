# Commercial release gates — 2026-12-26

## Architecture
- Vercel remains the Next.js production host; GitHub is source control, not an alternate host.
- Do not repoint the custom domain to GitHub Pages. Audit/remove the obsolete Pages domain only after owner approval.
- Preview tests are not evidence of production database alignment or verified payment settlement.

## Launch sequence
1. Confirm Vercel production deployment branch and DNS. Align production database migrations using a schema diff and backup; verify RLS, quotas and storage.
2. Verify administrator identity and approved role assignment. Test signup/confirmation, resend after cooldown, logout and sign-in with a dedicated owner-controlled mailbox. Validate SPF/DKIM/DMARC and mail delivery.
3. Keep paid checkout test-only until Stripe live verification, recurring prices, webhooks, entitlement reconciliation, refunds/cancellations, taxes and customer support are accepted. Approved plan prices: USD $0, $20 and $42 monthly. Prelaunch enquiries open the customer's mail composer, not a purchase.
4. Connect an owner-authorized n8n instance using HTTPS and a random shared secret of at least 32 characters (no leading/trailing whitespace). Validate a signed synthetic request and callback, idempotency, failure recovery, tenant scoping and per-workflow provider permissions. Only then allowlist each accepted workflow and enable the server release flag. Keep trade monitoring read-only/demo.
5. Confirm what the owner means by Compose AI / Composio before choosing an integration. Begin with explicit per-account authorization, minimal scopes, reviewable drafts and human approval. Treat messages as untrusted content, not instructions; no bulk outbound email or automatic sending during initial acceptance.
6. Validate metrics, hiring, academy, storage, TV and AI workspaces on the actual production environment. Confirm rollback and monitoring before release.

## Local rehearsal
The public automation desk now uses deterministic examples for nine catalogue workflows and an additional planned email-draft preview. It does not dispatch, store, call AI models, or connect to providers. Live requests use a fixed envelope and reject cross-origin mutations. Signed callback and dispatch transport are tested with synthetic inputs and mocked network calls. Rehearsal is not an external integration acceptance test.
