# Website engineering acceptance — 26 December 2026

This is a staged release checklist, not a claim that production or provider integrations are ready.

## DNS and HTTPS
- Canonical: https://www.xxxredplanet.com; apex redirects to www. Squarespace authoritative DNS continues managing the domain and Google Workspace email.
- Vercel DNS configuration reports both hosts correctly configured and no conflicts. Verify live public TLS, redirects and anonymous API responses before launch.
- Monitor the actual canonical domain (not the protected preview hostname). Run the read-only smoke script; it must fail on non-HTTPS, another origin, or a non-Red-Planet response.
- Existing production deployment is older than the engineering candidates; use owner-approved production gate (#52/#53). Enable scheduled smoke checks on the default branch through a reviewed monitoring-only change.

## Accounts, access, data
- Protect member password entry and password-manager autocomplete. Do not persist or inspect plaintext passwords. Verify Supabase Auth site URL, allowed confirmation redirects, email SMTP and confirmation enforcement; no localhost in production.
- Verify two isolated test users (member A/B) and explicitly authorized administrator: sign-up with confirmation, sign-in, refresh, explicit logout, expired/revoked sessions, profile save, denied cross-user CV/applications/private assets. Test employer reviewer and agency/artist permissions separately. No shared admin password as a substitute for named role assignment; legacy browser SDK token bridge requires a planned migration to one canonical server-managed session.
- Production audit: listed public tables have RLS enabled; four storage buckets are private. Review actual policies/grants and signed URLs; this alone does not prove isolation. Six SECURITY DEFINER warnings: four studio/research membership helpers, has_redplanet_role, academy enrollment. Preserve intentional role checks and plan minimum privilege changes with tests. Do not revoke blindly.
- Validate only browser-safe publishable or legacy anon keys reach runtime-config. Privileged and payment/AI/provider secrets remain server-side in approved secret stores. Never print, commit or put secrets into workflow payloads. Vercel sensitive values masked in metadata are not evidence of a configured or missing credential; verify through authorized readiness checks.
- CV and application routes return private no-store responses; avoid provider error payloads in logs. Test cross-user isolation and apply flow with Development data only.

## Automation preparation — all nine catalogue entries currently disabled
Each requires signed callback, unique run ID, atomic claim, scoped connector and owner approval before side effects. No production automation enabled in this candidate.
| Key | Development acceptance |
|---|---|
| daily_news_digest | Source-backed digest, duplicate filtering, approved destination |
| instagram_approved_publish | Synthetic draft, authorization and approval, no public post |
| instagram_content_drafts | Save draft and reviewer workflow |
| knowledge_catalog_refresh | Source provenance, consent, no private knowledge leakage |
| music_upload_alert | Known synthetic upload event, rights and recipients |
| performance_signals | Read-only mock metric source, missing data clearly shown |
| platform_health_monitor | Simulated failed check; log incident, no auto deploy or schema change |
| trading_risk_monitor | Demo/dry-run telemetry only, no order action |
| whatsapp_inquiry_triage | Consent, approved template/recipient, synthetic message and dry-run reply; no live send |

Notion, Gmail and WhatsApp/Composio integrations: scoped authorization, user consent, secure vault, separate Development credentials, no real outbound messages in tests. Existing n8n transport heartbeat does not establish workflow readiness. PR #49 contains readiness foundation. PR #61 addresses atomic dispatch and duplicate callbacks.

## Bot bridge preparation
The supplied validator is an inert contract for a read-only observation. It accepts demo, offline dry-run or backtest status, exact workspace binding, recent emission and increasing sequence. It rejects live mode, credentials, unsupported fields and order execution. No server route, persistent storage, broker credentials, live trading or external dispatch is added.
- Obtain the current Python bot source without secrets and a sanitized example telemetry output; do not infer actual health or backtest results.
- Worker identity must be bound to one workspace by a server-side mapping; authenticate signed transport, enforce timestamp window and atomic replay protection before any persistence. Use a separate Development service account/secret, never a public browser key; rotate secrets through a vault.
- Store redacted run summaries with immutable run ID, configuration version, data range, dataset/version, generated timestamp, backtester version, errors, deterministic test evidence and explicit mode. Do not confuse historical results with live returns. Dashboard is read-only and marks stale/missing data.
- No broker order endpoints, risk changes, real-money execution, credential collection or automated trading commands in this phase. PR #57 is the further demo connection-request draft. Demo and dry-run testing require the actual Python bot and appropriate test environment.

## Release gates
1. GitHub tests, lint, types, build, dependency audit.
2. Verified public HTTPS and read-only route smoke.
3. Review #52/#53; review launch branch #59 and conflicting overlapping PRs; isolate reviewed PRs, do not merge all in bulk.
4. Development authenticated acceptance for account, Studio/music, AI Teacher, careers and storage. Studio design #62 depends on Music foundation #50; AI foundation #49 remains staged.
5. Payment sandbox provider setup, merchant verification, signature/replay/refund tests, entitlement reconciliation; no actual charges or enabled checkout before sign-off.
6. Review accessibility, mobile navigation, broken links, consent, error states and content rights. No claim of commercial readiness until gates pass.
