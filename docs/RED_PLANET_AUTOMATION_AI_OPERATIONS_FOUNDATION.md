# RED PLANET Automation and AI Operations Foundation

## Architecture
- Next.js staff workspace: user-facing workflows, approvals, status and reports.
- Supabase: source of truth for users, roles, assignments, training, approved knowledge, workflow runs and audit metadata.
- n8n: integration/orchestration layer for scheduled and event-driven work.
- Python services: specialist compute and the RED PLANET trading engine.
- AI gateway: server-side routing to enabled OpenAI/ChatGPT, Gemini and Anthropic Claude models; availability depends on credentials, contracts and enabled APIs.

## n8n capabilities
Schedules, webhooks, queues, retries, error workflows and dead-letter handling; Gmail/Workspace, Slack, GitHub, Vercel, Supabase and approved CRM connectors; authorized social publishing; media ingest/transcription/captioning; collaborator onboarding and assignment; trading health alerts; CI/deployment and backup notifications.

## AI Training Center
- Department learning paths and role-based course access.
- Approved materials with owner, version, source, classification and review date.
- Secure knowledge ingestion with file checks, deduplication, chunking, embeddings and retrieval citations.
- Department assistants scoped to approved knowledge and user permissions.
- ChatGPT/OpenAI, Gemini and Claude adapters behind a server-side model gateway.
- Prompt/version registry, evaluations, red-team tests, feedback, cost quotas and fallback policy.
- Assignments, quizzes, submissions, reviewer feedback and manager dashboards.

## Self-healing operations
1. Monitor deployment, API, worker, queue, database and storage health.
2. Detect stale heartbeats and repeated error rates.
3. Gather redacted diagnostics and correlate traces.
4. Retry only idempotent jobs with bounded backoff.
5. Restart only approved stateless workers; never blindly restart trading execution.
6. Create an incident and notify its owner.
7. Require human approval for code edits, schema migrations, production deploys, permissions, finance operations or trading controls.
8. Verify recovery with smoke tests and close only after health signals recover.

AI-generated themes, TV topics, scripts, captions and schedules must enter a review queue. They must not silently replace the live homepage, publish unreviewed claims or post externally without approval.

## Security
Department/object RBAC and RLS; finance/trading separation; managed secret stores; scoped n8n credentials; signed webhooks; idempotency; audit events; retention rules; approval for public content, external messages, payments and production changes. Every integration needs an owner, data classification, scope and revocation process.

## Initial workflows
1. CI/Vercel deployment status and incident alerts.
2. Website/API health and stale telemetry monitors.
3. TV editorial review and publishing.
4. Media ingest/transcode/caption/thumbnail.
5. Social campaign scheduling and approved publishing.
6. Collaborator/video-editor invitations and assignments.
7. Academy enrolment, training reminders and AI tutor feedback.
8. Knowledge ingestion and assistant evaluation.
9. Trading bot heartbeat and daily risk digest.
10. Finance reconciliation and payroll approvals (restricted, initially read-only).
11. Executive daily operations digest.
12. Backup/restore verification and incident follow-up.
