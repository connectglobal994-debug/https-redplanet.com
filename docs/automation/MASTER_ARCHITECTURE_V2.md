# RED PLANET Automation Infrastructure — Master Architecture v2.0

**Status:** Approved target architecture; implementation foundation in progress  
**Architecture:** Fully independent departmental infrastructure  
**Owner:** RED PLANET leadership  
**Technical steward:** CORE  
**Primary application repository:** `connectglobal994-debug/https-redplanet.com`

## 1. Governing decision

RED PLANET adopts **fully independent infrastructure**. Every department operates its own automation stack. Independence is a hard architectural boundary, not a naming convention or a collection of folders inside one shared n8n instance.

Each department receives:
- its own n8n instance and deployment lifecycle;
- its own agent runtime, system prompts, tools and model configuration;
- its own workflow database and execution history;
- its own credential vault and provider connections;
- its own service identities, access policies, logs, backups, monitoring and recovery procedures;
- its own release pipeline, environment configuration, owner and operational budget.

A department must be able to continue its approved work when another department's automation stack is unavailable. No department may read another department's workflow database, execution payloads, secrets or private agent context by default.

## 2. Topology

```text
                         RED PLANET GOVERNANCE
                   Leadership / Policy / Audit Standards
                                  |
                 JARVIS — central intelligence & reporting
                 (no default access to department secrets)
                                  |
             Approved, authenticated cross-department contracts
             (allowlisted events, APIs, summaries and decisions)
          _________|______________|______________|____________
         |         |              |              |            |
      CORE       ORBIT         MARKETING        MEDIA       CAPITAL ...
   Technology  Executive       Growth/PR       Music/TV     Finance
         |         |              |              |            |
   Own n8n     Own n8n         Own n8n         Own n8n      Own n8n
   Own agents  Own agents      Own agents      Own agents   Own agents
   Own DB      Own DB          Own DB          Own DB       Own DB
   Own vault   Own vault       Own vault       Own vault    Own vault
   Own logs    Own logs        Own logs        Own logs     Own logs
   Own CI/CD   Own CI/CD       Own CI/CD       Own CI/CD    Own CI/CD
         |         |              |              |            |
   Department-approved external systems and services
                                  |
                  RED PLANET Portal (management view)
           federated status and approved cross-department data
```

JARVIS and the Portal are coordination and visibility layers. They are not a shared execution engine, shared workflow database or universal credential holder.

## 3. Department stack standard

Each department stack is provisioned independently with:
1. **Automation orchestrator:** dedicated n8n deployment, isolated network boundary and separate instance encryption key.
2. **Agent runtime:** separate service/runtime, agent identity, tool allowlist, model settings, prompt/version history and resource limits.
3. **Workflow database:** dedicated database/schema owned by that department's n8n deployment; no shared workflow or execution tables.
4. **Credential vault:** credentials created and stored within the department's approved secret boundary. No credentials copied into Git, prompts, logs, Portal frontend or shared databases.
5. **Application data:** department-owned data store where needed. Shared corporate records are accessed only through explicit, narrow APIs or event contracts.
6. **Observability:** independent logs, metrics, traces, alert routing and retention controls.
7. **Resilience:** independent backup, restore test, incident runbook, kill switch and recovery objective.
8. **Delivery:** separate dev/staging/production configuration and promotion approvals.

Use a consistent baseline and reusable infrastructure-as-code modules, but deploy a separate instance and separate state for each department. Reuse templates, not live infrastructure or credentials.

## 4. Central governance and interoperability

The central governance layer may define:
- department identifiers and accountable human owners;
- organization-wide security, privacy, retention and risk policies;
- approved cross-department message schemas;
- common identity federation and role naming;
- management reporting requirements and audit standards.

It must not centralize departmental workflow execution or hold all departmental secrets.

Cross-department communication must use explicit contracts:
- authenticated service-to-service APIs or signed events;
- allowlisted sender, receiver, event type and fields;
- schema validation, timestamps, expiry and replay protection;
- correlation IDs and idempotency keys;
- data minimization and redaction;
- receiver-side authorization and audit logging.

A department may publish an approved status or business event; it does not grant the receiver direct database access. JARVIS receives only the minimum approved summaries and signals required for coordination.

## 5. Responsibility boundaries

| Component | Responsibility | Prohibited default |
|---|---|---|
| Department n8n | Department workflow execution | Cross-department database/secret access |
| Department agents | Bounded specialist reasoning and tool use | Unrestricted admin or arbitrary tool access |
| Department database | Workflow state and department-owned records | Shared execution database |
| Department vault | Department provider credentials | Organization-wide credential pool |
| JARVIS | Request classification, coordination, summaries and escalation | Bypassing approvals or directly executing department actions |
| RED PLANET Portal | Federated management visibility and human approvals | Browser-side secrets or direct n8n admin access |
| Corporate governance | Policies, identity standards and approved data contracts | Centralized runtime dependency for every department |

## 6. Initial department map

The list is a starting inventory and can expand. Every confirmed department gets a separately deployed stack.

| Department key | Scope | Example initial workflows |
|---|---|---|
| executive | Leadership and coordination | Operating brief, decision register, overdue-action escalation |
| technology | Engineering, infrastructure and AI | Deployment alerts, incident triage, backup verification |
| marketing | Social, growth and campaigns | Content planning, campaign reporting, approved publishing |
| media | Music, TV, studio, PR and distribution | Release checklist, upload notification, rights-review routing |
| capital | Finance, economics and capital allocation | Invoice intake, expense review, cash reporting |
| operations | Business operations and service delivery | Work queues, SLA alerts, operating scorecards |
| people | Recruitment and people operations | Candidate intake, interview scheduling, onboarding |
| sales | Sales, partnerships and commercial development | Lead intake, qualification, follow-up drafts |
| support | Customer and community support | Inquiry classification, response drafts, escalation |
| education | Academy and AI Teacher | Enrollment events, lesson reminders, progress reporting |
| trading | Trading technology and risk | Isolated read-only health/risk telemetry; broker execution remains separately secured |

Department names, human owners and actual deployment count must be confirmed before provisioning production instances. This inventory does not imply all departments are already deployed.

## 7. Identity, access and secrets

- Each department has unique n8n admin identities, agent service accounts, database credentials, vault paths and webhook secrets.
- Use least-privilege roles and short-lived tokens where supported.
- Separate credentials for development, staging and production.
- Do not reuse a service-role key or provider credential across departments.
- Central identity federation may authenticate human users, but department authorization is enforced inside each department boundary.
- JARVIS receives no direct access to department vaults. Any delegated operation uses a scoped, expiring capability issued by the owning department and bound to a specific action.
- Rotate credentials on a defined schedule and immediately after suspected compromise.
- Redact tokens, personal data and sensitive payloads from logs.
- Require MFA for privileged human access.

## 8. Risk tiers and human approvals

| Tier | Examples | Default rule |
|---|---|---|
| R0 — Read-only | Internal reports, health checks, summaries | May run automatically within read permissions |
| R1 — Reversible internal | Internal task creation, draft generation, tagging | May auto-run when owner and policy permit |
| R2 — External or consequential | Email/DM, publishing, candidate communication, CRM writes | Recorded human approval before side effect |
| R3 — Financial, legal, security or production | Payments, contracts, trading execution, access changes, destructive operations, production releases | Explicit authorized approval; dual approval where policy requires |

Approvals bind to the exact action, target, payload digest, requester, approver, expiry and decision. Material payload changes invalidate approval. Missing, expired or ambiguous approval means do not execute.

Trading must remain isolated from general company automation. Other departments may receive explicitly approved read-only telemetry; they must not receive broker credentials or a trading execution route by default.

## 9. Shared corporate data and the existing Supabase estate

The current RED PLANET Supabase development and production projects already contain `rp_automation_workflows` and `rp_automation_runs`. Each environment currently has 9 registered workflow definitions, 0 recorded runs and 0 enabled workflows; entries are marked `needs_setup`. These are catalogue records, not evidence of deployed n8n workflows.

Those existing tables are a legacy/shared portal registry. They must not become the runtime database for every independent n8n instance. The target is:
- each department's n8n instance owns its workflow definitions, credentials and execution state in its own database;
- each department exposes a narrow status/event API for approved management visibility;
- the Portal's central Supabase project stores only the minimum corporate directory, cross-department approval references, approved status summaries and audit metadata;
- no central table stores department secrets, full sensitive execution payloads or cross-department agent memory.

Before changing the current schema, inspect existing RLS, role helpers and consumers. Introduce versioned migrations, negative authorization tests and a documented compatibility plan. Do not perform ad-hoc production DDL.

## 10. Execution contract

Every department workflow must:
1. receive a typed event or authenticated request;
2. authenticate the caller and verify signature/replay controls;
3. authorize department, workflow, actor and action;
4. validate schema and data boundaries;
5. classify risk;
6. obtain a valid approval where required;
7. deduplicate with an idempotency key;
8. execute the smallest permitted side effect;
9. record a redacted result and correlation ID in the department's database;
10. verify provider outcome where possible;
11. notify the owner and escalate failures or ambiguous outcomes.

Assume at-least-once delivery. Design side effects to be idempotent. A timeout is not proof that an external action failed.

## 11. Reliability and disaster recovery

Each department independently maintains:
- health and availability monitoring;
- bounded exponential retries with jitter for transient failures;
- manual-review/dead-letter handling for exhausted or ambiguous runs;
- per-workflow and department-wide kill switches;
- encrypted backups and tested restoration;
- incident contacts and escalation paths;
- defined RPO/RTO targets based on business criticality;
- dependency inventory and recovery runbook.

A central outage must not stop departmental execution where local policy and dependencies allow. A department outage must not cascade to other departments. Cross-department messages should queue safely or expire according to contract.

## 12. Environments and release controls

Every department has separate development, staging and production environments. Workflow exports, agent code, policy configuration and infrastructure definitions are version-controlled without secrets. Production changes require review, tests, owner acceptance, rollback plan and explicit promotion. Production workflows start disabled until individually approved.

## 13. Rollout strategy

Do not provision every department at once. Establish a repeatable golden stack, validate it, then deploy department by department.

**Phase 0 — Architecture and inventory**
- [x] Confirm fully independent departmental infrastructure.
- [x] Identify primary application repository and existing Supabase environments.
- [x] Inspect current workflow/run catalogue and RLS baseline.
- [ ] Confirm department roster, owners, criticality and data classification.
- [ ] Confirm hosting model, regions, budget and n8n licensing/API eligibility.

**Phase 1 — Golden department stack**
- [ ] Select one low-risk pilot department (recommended: technology/CORE).
- [ ] Provision isolated n8n, agent runtime, database, vault, network and monitoring.
- [ ] Configure separate dev/staging/prod and backup/restore.
- [ ] Export and preserve any existing n8n workflows before changes.
- [ ] Run a read-only health/report workflow and failure-recovery test.

**Phase 2 — Governance and portal federation**
- [ ] Define cross-department API/event contracts and service identity.
- [ ] Implement central department directory and minimal status reporting.
- [ ] Add approval records bound to action payload digests.
- [ ] Add RLS and negative authorization tests.
- [ ] Ensure the Portal never holds n8n admin credentials or provider secrets.

**Phase 3 — Department rollout**
- [ ] Create infrastructure-as-code templates and isolated state per department.
- [ ] Deploy each department with its own accountable owner and budget.
- [ ] Test isolation: prove one department cannot read or execute in another.
- [ ] Test independent failure, restore and credential rotation.
- [ ] Migrate workflows only after export, review and owner acceptance.

**Phase 4 — Controlled production**
- [ ] Promote individual workflows after test evidence and approval.
- [ ] Keep external publishing, outbound communications, financial and production actions approval-gated.
- [ ] Keep trading execution isolated and disabled unless separately authorized and validated.
- [ ] Review cost, reliability, security and operational ownership quarterly.

## 14. Current blockers

1. **n8n access:** no n8n API/MCP connector is currently available in this workspace. Provide the instance URL and arrange a scoped API key directly in an approved secret manager; never paste keys into chat or Git.
2. **Hosting and licensing:** choose n8n Cloud or self-hosted per department, confirm API access eligibility, region, resource sizing and support model.
3. **Cost approval:** fully independent instances increase hosting, database, monitoring, backup and maintenance costs. Obtain a per-department operating budget before provisioning.
4. **Department ownership:** confirm accountable human owners and authorized approvers.
5. **Existing workflow baseline:** export any live n8n workflows before migration. Existing Supabase catalogue rows are not proof of live workflows.

## 15. Self-hosted cloud deployment standard

Leadership has selected **self-hosting on RED PLANET-controlled cloud infrastructure**. n8n Cloud is not the departmental execution platform.

The cloud provider is still a separate decision. The target deployment must satisfy these provider-neutral requirements:

- The cloud organization and billing ownership belong to RED PLANET, not an individual contractor.
- Use a separate cloud account/project/subscription per department where the provider supports it. Otherwise, use a dedicated VPC/network, isolated compute, database, encryption keys, secret namespace, object-storage bucket and IAM boundary per department.
- Deploy n8n as pinned container images on a managed container service or hardened Linux hosts. Do not expose the n8n editor/database ports directly to the public internet.
- Use PostgreSQL for production n8n persistence. Do not use SQLite for production departmental stacks.
- Put public webhooks behind HTTPS ingress/reverse proxy with correct public webhook URL and trusted-proxy configuration.
- Keep the n8n encryption key stable, unique per department and backed up separately in a protected secret manager. Never reuse an encryption key between departments.
- Add Redis and worker processes for queue-mode workloads when required by measured throughput; keep Redis private to the department. n8n's official queue-mode model uses a main process, Redis queue and workers, and workers must share that department's encryption key.
- Store backups off-host, encrypt them, and test restoration of both database state and credential-decryption material.
- Pin n8n and database versions; deploy upgrades to staging first and promote only after workflow and restore tests.
- Restrict ingress/egress, use private subnets for databases and Redis, enforce TLS, apply OS/container patching, and centralize security alerts without centralizing workflow payloads or credentials.

### Reference implementation profile

For the first pilot, use a single-department production-grade container stack:
- HTTPS ingress / reverse proxy;
- n8n main service;
- dedicated PostgreSQL database;
- department-specific persistent volume;
- department-specific secret and encryption key;
- off-host encrypted backup;
- health checks, logs, metrics and alerting.

Add Redis and separate workers when workload requirements justify queue mode. Avoid Kubernetes at the first pilot unless the chosen provider, team capacity and workload justify its operational complexity. Build infrastructure-as-code so each department can be provisioned from the same reviewed template with separate state and secrets.

### AWS reference option (not yet selected)

AWS is a viable candidate because n8n publishes an official ECS Fargate hosting example using RDS PostgreSQL, ElastiCache Redis, S3 binary storage, HTTPS ingress and worker scaling. A strong isolated design would use AWS Organizations with separate department accounts, VPCs, IAM roles, KMS keys, Secrets Manager paths, RDS databases and ECS services. The central governance account would receive only approved metadata/events.

This is a reference design, not a decision that AWS has been selected or that any AWS resources exist. Confirm the cloud provider, account ownership, region and cost envelope before provisioning.

### n8n licensing check

For internal RED PLANET use, n8n's Community edition may be suitable where only RED PLANET personnel create or edit workflows. If RED PLANET exposes workflow creation/configuration to customers or third parties through the Portal, API or agents, or offers n8n as a hosted service, obtain written licensing guidance and any required commercial agreement before launch. Paid features such as SSO, environments, external secrets, projects and Git-based version control vary by edition; verify required capabilities and current plan terms before selecting the operating model.

## 16. Decisions still required

1. **Cloud provider:** AWS, Azure, Google Cloud, or another provider.
2. **Cloud ownership:** confirm the RED PLANET-controlled organization/account and billing owner.
3. **Primary region:** choose based on data residency, latency, service availability and recovery requirements.
4. **Pilot department:** CORE/Technology is recommended.
5. **Pilot budget and availability target:** approve monthly spend, backup retention, RPO/RTO and on-call ownership.
6. **n8n edition/license:** confirm internal-only usage or obtain commercial licensing guidance if the Portal will expose workflow authoring/configuration to external users.

## 17. Definition of done

The architecture is operational only when each pilot department can authenticate, authorize, approve, execute and reconcile a workflow within its own stack; prove that other departments cannot access its data or credentials; publish only approved minimal status to the Portal; survive another department's outage; and restore from its own backup.

---

## Official technical references
- n8n API: https://docs.n8n.io/api/
- n8n API authentication: https://docs.n8n.io/api/authentication/
- n8n official hosting examples: https://github.com/n8n-io/n8n-hosting
- n8n queue mode: https://docs.n8n.io/hosting/scaling/queue-mode
- n8n licensing FAQ: https://support.n8n.io/article/can-i-use-your-license-for-my-use-case
- Supabase database migrations: https://supabase.com/docs/guides/deployment/database-migrations
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase production security: https://supabase.com/docs/guides/security/production-checklist
