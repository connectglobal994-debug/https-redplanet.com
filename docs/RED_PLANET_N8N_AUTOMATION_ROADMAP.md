# RED PLANET n8n Automation Architecture & Roadmap

**Status:** Proposed architecture; no n8n instance or credentials assumed  
**Purpose:** Automate repetitive work while preserving human approval and auditability

## 1. Operating model

Use n8n as the orchestration and integration layer. Keep Supabase/Postgres as the source of truth for users, tasks, approvals, business records and audit events. Keep Next.js as the staff interface. n8n should not become a second database or an uncontrolled autonomous operator.

Event flow:
1. A trusted application event or scheduled trigger starts a workflow.
2. Validate event schema, tenant/department scope, actor and idempotency key.
3. Fetch only the minimum required data using a scoped service identity.
4. Run deterministic rules first; use AI only for classification, summarisation or drafting where appropriate.
5. Route high-impact actions to a human approval queue.
6. Execute approved action via official provider API.
7. Record result, provider event ID, status, retries and correlation ID.
8. Notify the relevant team and surface failures in an operations queue.

## 2. Proposed deployment

**Pilot:** n8n Cloud or a single self-hosted instance with managed Postgres, HTTPS, backups, restricted network ingress and secret management. Select after comparing operating cost and data-location requirements.

**Scale:** n8n queue mode with a main process, Redis queue and dedicated workers. n8n documentation describes this model: the main process receives triggers, Redis queues executions and workers process them. Do not enable queue mode until execution volume justifies the extra infrastructure. https://docs.n8n.io/hosting/scaling/queue-mode/

**Security controls:**
- SSO/MFA where available; distinct users and project RBAC.
- Separate n8n projects by department and data classification.
- Use personal/end-user credentials for user-owned social accounts; never share one employee's personal OAuth token with all workflows.
- Project credentials for organization-owned integrations only; restrict credential use and editor access.
- Separate production and development credentials/instances.
- Use allowlisted outbound domains and provider APIs.
- Keep execution payload retention minimal; redact PII and secrets.
- No credentials in workflow JSON, code nodes, logs or prompts.
- Signed webhook requests, replay protection and rate limits.
- Restrict who can edit/publish workflows; require peer review for finance, HR and customer-facing flows.
- Maintain workflow export/version control and rollback.

n8n credential and project role guidance: https://docs.n8n.io/credentials/ and https://docs.n8n.io/user-management/rbac/

## 3. Workflow portfolio by department

| Department | Repetitive work | Trigger | Automation | Human gate |
|---|---|---|---|---|
| Executive / Operations | Daily status and blocker report | Weekday schedule | Collect task states, overdue items, risks; draft digest | Lead approves distribution |
| Technology | CI failures, deployment and uptime summaries | GitHub/Vercel webhook | Summarise failed checks, create issue/task, notify owner | Production changes remain manual approval |
| Academy | Onboarding and course reminders | Enrollment / due date | Assign learning path, reminders, completion report | Manager verifies practical competency |
| Academy / AI | Knowledge updates | Approved document published | Parse, chunk, embed, index and version | Knowledge editor approves source before indexing |
| Marketing | Campaign calendar and performance report | Schedule / provider webhook | Pull authorized metrics, compute deltas, draft report | Content owner approves publishing |
| Marketing | Content submission and review | New deliverable | Validate fields, create task, route to reviewer | Human approves public post |
| Music | Artist submission triage | New submission | Validate file metadata, create review task, notify A&R | Rights and editorial approval |
| Music | Release checklist | Release status change | Generate checklist, due-date reminders, asset verification | Release manager approves release |
| TV / Editorial | Story intake and fact-check checklist | New article draft | Create source checklist, request review, schedule reminders | Editor/legal approves publish |
| TV / Media | Transcoding and processing status | Media provider webhook | Update job state, retry transient errors, alert on failure | Producer approves final publish |
| Partnerships | Lead follow-up | CRM stage / inactivity | Draft personalized follow-up, schedule reminder | Owner approves message |
| Jobs | Application routing | New application | Assign reviewer, acknowledge receipt, remind on SLA | Hiring manager decides |
| Finance | Invoice intake | New invoice | OCR/extract fields, validate duplicates, route for coding | Finance approves posting/payment |
| Finance | Daily reconciliation | Bank/provider statement import | Match references, flag exceptions, draft summary | Finance resolves unmatched items |
| Finance | Cash report | Daily/weekly schedule | Pull read-only accounting balances and produce forecast draft | Controller reviews before circulation |
| People / HR | Leave and onboarding | HR status event | Reminders, checklist, approved notices | HR approves sensitive changes |
| Trading Systems | Service health | Python service heartbeat | Alert on offline service, summarize safe telemetry | No trade execution or strategy changes |
| Customer Care | Support routing | Inbox webhook | Classify, prioritise, draft reply, assign agent | Human sends sensitive or disputed replies |

## 4. Priority order

**P0 — Internal reliability (week 1):** daily team report, task reminders, GitHub CI/deployment alerts, Academy assignment notifications, workflow failure alert.

**P1 — Department productivity (weeks 2–3):** knowledge ingestion after approval, marketing content approval, partnership follow-up drafts, jobs reviewer assignment, music/TV production checklists.

**P2 — Finance read-only (weeks 3–4):** invoice intake, provider settlement import, bank feed import, reconciliation exceptions, cash report. No payment initiation.

**P3 — Controlled provider actions (after security review):** social publishing, customer-care responses, payment collection status, payroll exports. Every action needs consent, provider approval, scoped token and approval policy.

## 5. Workflow standards

Every workflow must include:
- Name, department, owner, purpose, trigger and expected SLA.
- Input/output schema and data classification.
- Idempotency key and duplicate-delivery handling.
- Timeout, retry policy with backoff and dead-letter/failure path.
- Human approval node for external, financial, HR or public actions.
- Audit record in RED PLANET database with workflow version and correlation ID.
- Error notification to an owner, not only to the workflow creator.
- Test fixtures, dry-run mode and rollback instructions.
- Retention policy for execution data.

## 6. AI policy

Use AI for drafts, extraction, classification, search and summaries. Use deterministic code for balances, entitlement checks, statutory calculations, payment status and risk limits. Do not let an AI agent initiate transfers, change payroll, publish public content, execute trades, change access permissions or deploy production code without explicit human authorization.

## 7. Practical first 10 workflows

1. Daily executive operations digest.
2. Overdue task and deliverable reminders.
3. GitHub PR/CI/Vercel deployment status notifications.
4. Academy enrollment and lesson reminders.
5. Approved knowledge-base document ingestion.
6. Marketing content approval and calendar reminders.
7. Campaign weekly performance report.
8. Partnership lead follow-up draft and CRM task.
9. TV story source-check and editor review queue.
10. Music submission acknowledgement and A&R review assignment.

## 8. Delivery estimate

- Week 1: instance, identity, credential model, audit schema, 5 P0 workflows.
- Week 2: department project separation, 5 P1 workflows, alerting and workflow tests.
- Week 3: Marketing, Academy, Jobs, Music and TV workflows.
- Week 4: read-only finance integrations and reconciliation.
- Weeks 5–6: controlled provider integrations, security testing, user training and monitoring.

The timeline assumes one automation engineer plus part-time departmental owners and approved provider access. It does not assume the n8n account, hosting, OAuth apps or banking agreements already exist.
