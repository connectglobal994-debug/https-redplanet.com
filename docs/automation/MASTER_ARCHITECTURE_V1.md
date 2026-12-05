# RED PLANET Automation Infrastructure — Master Architecture v1.0

**Status:** Approved architecture; implementation foundation in progress  
**Architecture:** Hybrid — centralized intelligence, departmental autonomy  
**Owner:** RED PLANET leadership  
**Technical steward:** CORE  
**Primary application repository:** `connectglobal994-debug/https-redplanet.com`

## 1. Mission

Build a secure, observable, recoverable automation platform that coordinates company-wide work without collapsing every department into one agent or one workflow.

The platform must:
- reduce repetitive work and hand-off delays;
- make ownership, approvals and outcomes visible;
- preserve departmental specialization;
- keep authoritative records in RED PLANET systems;
- prevent unapproved external, financial, account or production actions;
- support gradual adoption without disrupting existing website services.

## 2. System boundaries and responsibilities

| Layer | System | Responsibility | Must not become |
|---|---|---|---|
| Experience | RED PLANET Portal | Human command centre, task/approval UI, reports | Workflow engine or secret store |
| Intelligence | JARVIS / OpenAI | Interpret requests, plan, classify, delegate, summarize | Unrestricted administrator |
| Governance | RED PLANET policy layer | Identity, RBAC, risk tiers, approval rules, audit | Informal prompt-only security |
| Orchestration | n8n | Triggers, workflow execution, retries, integrations | Authoritative business database |
| System of record | Supabase / Postgres | Users, departments, agents, workflow registry, runs, approvals, audit | Public credential vault |
| Source control | GitHub | Versioned workflow exports, code, migrations, reviews | Production runtime secret store |
| Delivery | Vercel | Portal hosting, previews, application delivery | Background workflow scheduler |
| External services | Gmail, Drive, Slack, CRM, Meta, WhatsApp, analytics, etc. | Approved business capabilities | Unreviewed sources of truth |

JARVIS coordinates and delegates. n8n executes deterministic processes. Department agents provide bounded specialist reasoning. Supabase records state. The Portal exposes approved human controls.

## 3. Hybrid operating model

### Central authority
JARVIS may:
- classify requests and route them to a department;
- ask an agent to prepare analysis or a draft;
- collect results and produce management summaries;
- request an approval;
- monitor workflow health and escalate failures.

JARVIS may not bypass database permissions, invent approvals, expose credentials, or independently authorize high-impact actions.

### Department autonomy
Each department owns its work queue, specialist agent instructions, workflow definitions, KPIs and accountable human owner. Department agents may only call tools granted to their permission profile.

### Human authority
A human remains accountable for:
- external communications and public publishing;
- hiring decisions and candidate rejection;
- contracts, commitments and partnership terms;
- payments, refunds, transfers and accounting adjustments;
- trading account changes, order execution and risk overrides;
- access-control changes, production releases and destructive data changes.

## 4. Department map

| Department key | Scope | Example automations |
|---|---|---|
| executive | Management and coordination | Daily operating brief, overdue action escalation, approval digest |
| finance | Finance and capital | Invoice intake, expense categorization, cash-position reporting |
| marketing | Marketing, social and PR | Content planning, campaign reporting, approved publishing queue |
| music | Music and entertainment | Upload notifications, release checklist, rights-review routing |
| people | HR and recruitment | Candidate intake, interview scheduling, onboarding checklist |
| technology | Engineering and AI | Deployment notifications, incident triage, backup verification |
| sales | Sales and partnerships | Lead intake, qualification, follow-up drafts, pipeline digest |
| support | Customer support | Inquiry classification, response drafts, escalation |
| education | Academy and AI Teacher | Enrollment events, lesson reminders, progress reporting |
| trading | Trading technology | Read-only health and risk telemetry; execution remains isolated |

Department keys are stable machine identifiers. Display names and human ownership are managed separately.

## 5. Execution contract

Every workflow must implement the following logical contract:

1. **Receive:** accept a typed event or authenticated request.
2. **Authenticate:** validate the caller and service identity.
3. **Authorize:** check user, department, workflow and action permissions.
4. **Validate:** validate payload schema, required fields and data boundaries.
5. **Classify risk:** assign a risk tier before any side effect.
6. **Approve:** obtain a recorded human decision when required.
7. **Deduplicate:** use an idempotency key to prevent duplicate side effects.
8. **Execute:** run the smallest permitted action.
9. **Record:** persist status, timestamps, external execution ID and redacted result.
10. **Verify:** confirm the external action's outcome where possible.
11. **Notify:** notify the owner and escalate failure or ambiguity.

Use a correlation ID across portal request, database run, n8n execution and external provider request. Assume delivery is at-least-once; design side effects to be idempotent. Never interpret a timeout as proof that an external action failed.

## 6. Risk and approval policy

| Tier | Examples | Default rule |
|---|---|---|
| R0 — Read-only | Reports, health checks, internal summaries | May run automatically within read permissions |
| R1 — Reversible internal | Internal task creation, draft generation, tagging | May auto-run when owner and policy permit |
| R2 — External or consequential | Email/DM, publishing, candidate communication, CRM changes | Human approval before side effect |
| R3 — Financial, legal, security or production | Payments, contracts, trading execution, access changes, destructive operations, production deploys | Explicit authorized human approval; dual approval where policy requires |

An approval is bound to a specific action, target, payload digest, requester, approver, expiry and decision. Any material payload change invalidates the approval. Expired, missing or ambiguous approval means **do not execute**.

Trading is a separately isolated system. Company-wide automation may consume approved read-only telemetry; it must not gain broker credentials or an execution path by default.

## 7. Data and integration design

### Existing foundation discovered
Both `red-planet-development` and `red-planet-production` currently contain:
- `rp_automation_workflows` — workflow catalogue;
- `rp_automation_runs` — execution records.

Each environment currently has 9 registered workflows, 0 recorded runs and 0 enabled workflows. The existing entries are disabled and marked `needs_setup`. They are definitions, not proof of live n8n workflows.

The current run model supports `awaiting_approval`, `queued`, `running`, `succeeded`, `failed`, `blocked` and `cancelled`. Existing RLS policies allow authenticated users to read workflow definitions, insert their own requests only for enabled workflows, and read their own runs or runs visible to privileged roles. There is no separate approval record table in the current public table inventory.

### Target control-plane entities
Extend the existing schema through reviewed, version-controlled migrations. Do not duplicate the current workflow or run tables.

| Entity | Purpose |
|---|---|
| departments | Stable department registry and accountable owner |
| agents | Department agent identity, version, owner and permission profile |
| workflow approvals | Immutable approval decision bound to run and payload digest |
| integration registry | Provider, capability, connection status and secret reference (never secret value) |
| workflow events | Correlation, callback and state-transition record |
| workflow registry extensions | Department, agent, risk tier, version and n8n workflow reference |

Keep secrets in n8n credential storage or Supabase/Vercel server-side secrets. Database records may store only a secret reference, provider metadata and non-sensitive configuration. Never store API keys, OAuth refresh tokens, passwords or broker credentials in JSON configuration, logs, browser code or Git.

### Integration lifecycle
`planned → setup_required → connected_test → verified → enabled`

A connector is not production-ready merely because credentials exist. Validate scopes, ownership, least privilege, test behavior, rate limits, failure handling and auditability first.

## 8. Environment and release model

- **Local:** schema and workflow development; synthetic data only.
- **Development:** integration tests and non-production credentials.
- **Staging:** production-like end-to-end tests and approval checks.
- **Production:** explicitly promoted, reviewed and monitored workflows only.

Production workflows default to inactive. A workflow may be promoted only after its export is versioned, tests pass, permissions are reviewed, rollback is defined and an accountable owner accepts the release.

Database schema changes must be represented by migrations in source control, tested in development, reviewed, then promoted in order. Do not make ad-hoc production DDL changes.

## 9. Reliability, observability and incident handling

Every workflow should expose:
- success/failure/blocked counts;
- duration and queue delay;
- last successful execution;
- retry count and dead-letter or manual-review count;
- owner and escalation destination;
- external service status;
- cost or usage where available.

Failure policy:
- retry only transient failures with bounded exponential backoff and jitter;
- do not retry non-idempotent external actions without checking provider state;
- move exhausted or ambiguous runs to manual review;
- preserve a redacted error summary and correlation ID;
- alert the workflow owner and operations;
- provide a safe disable switch per workflow and a company-wide automation halt.

## 10. Security requirements

- Enforce RLS on every exposed table and test allow/deny behavior for anonymous, authenticated, department and administrator roles.
- Use server-side service credentials only in trusted runtimes; never expose service-role or secret keys to browsers.
- Use least-privilege integration credentials and rotate them.
- Validate signed webhooks and reject replayed requests.
- Store approval decisions as append-only audit events.
- Redact tokens, personal data and sensitive payload fields from logs.
- Separate test and production credentials.
- Require MFA and secure account recovery for privileged operators.
- Review security advisor findings before production expansion.

## 11. Initial workflow portfolio

Start with low-risk workflows that create operational visibility:
1. Daily company operations digest.
2. Overdue task and deadline escalation.
3. New website inquiry triage (draft/route only).
4. New job application intake and reviewer notification.
5. New music submission notification and rights-review routing.
6. Deployment status and failure notification.
7. Supabase health and backup verification.
8. Department KPI collection and weekly scorecard.
9. Approval queue digest.

Only after these pass should we enable external publishing, outbound email, CRM writes or financial workflows. Trading remains read-only from the company orchestration layer.

## 12. Delivery gates

### Gate A — Foundation
- [x] Confirm hybrid architecture.
- [x] Identify development and production Supabase projects.
- [x] Inspect existing workflow/run registries.
- [x] Confirm all 9 catalogue entries are disabled and no runs are recorded.
- [ ] Connect to the actual n8n instance using a scoped API key or approved MCP connection.
- [ ] Export and version existing n8n workflows before making changes.

### Gate B — Governance
- [ ] Design and review department, agent, integration and approval schema.
- [ ] Add RLS and negative authorization tests.
- [ ] Implement approval binding, expiry and immutable audit.
- [ ] Add idempotency and correlation contracts.

### Gate C — Execution
- [ ] Build and test one read-only n8n workflow.
- [ ] Add authenticated n8n-to-Supabase callback.
- [ ] Verify execution state reconciliation and duplicate protection.
- [ ] Add alerts, retries and safe halt.

### Gate D — Portal
- [ ] Add workflow catalogue and owner views.
- [ ] Add approval queue and run history.
- [ ] Add department and agent administration.
- [ ] Add integration health and operational reporting.

### Gate E — Controlled rollout
- [ ] Pilot with one department.
- [ ] Review outcomes and permissions.
- [ ] Expand by department.
- [ ] Promote production workflows individually.

## 13. Immediate blockers and operator inputs

1. **n8n access:** no n8n API or MCP connector is currently available in this ChatGPT workspace. The n8n public API uses an API key in the `X-N8N-API-KEY` header. Create a scoped, expiring key in n8n and store it directly in the approved secret manager; do not paste it into chat or commit it.
2. **n8n instance URL and plan:** confirm the Cloud subdomain and whether the account supports public API access. n8n documents API access for eligible Cloud plans and self-hosted instances; free trials do not include it.
3. **Workflow exports:** export the current workflows before edits so the baseline can be restored.
4. **Department owners:** confirm the accountable human owner for each department before assigning live permissions.

## 14. Definition of done

The infrastructure is not considered operational until a test request can be authenticated, authorized, approved when necessary, executed once in n8n, reconciled to a Supabase run record, displayed in the Portal, and safely disabled or recovered after a simulated failure.

---

## Official technical references
- n8n API reference: https://docs.n8n.io/api/
- n8n API authentication: https://docs.n8n.io/api/authentication/
- Supabase migrations: https://supabase.com/docs/guides/deployment/database-migrations
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase production security: https://supabase.com/docs/guides/security/production-checklist
