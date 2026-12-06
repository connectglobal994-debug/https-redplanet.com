# RED PLANET Internal AI Portal — Architecture & Delivery Plan

**Status:** Architecture proposal for engineering review  
**Owner:** RED PLANET operations / technology  
**Working branch:** `feat/red-planet-main-platform-consolidation`

## 1. Product objective

Create one internal operating portal where every approved team member has an individual profile, role-aware department dashboard, AI workstation, assignments, training, approved knowledge access and deliverable submissions. The portal is the staff operating layer of RED PLANET, not a public social network and not a replacement for finance, payroll, broker or provider systems.

## 2. User experience

### Every team member
- Personal profile: verified identity, department, role, manager, status, skills and onboarding checklist.
- My dashboard: today's priorities, overdue tasks, due dates, team announcements and KPIs the user is allowed to see.
- My AI workstation: approved assistants, department knowledge search, chat history, file uploads subject to policy, citations to source material and feedback.
- My assignments: task brief, owner, reviewer, acceptance criteria, due date, status, comments and evidence attachments.
- Academy: assigned learning paths, resources, assessments, progress and certificates/approval records.
- Deliverables: draft submission, version history, reviewer feedback, accepted/rejected state and immutable submission timestamps.

### Department leads
- Department dashboard: workload, deadlines, deliverable queue, learning progress and approved metrics.
- Team assignment and review tools, without access to other departments' restricted data by default.
- Department knowledge base curation: upload, classify, version, approve, archive and set visibility.
- Assistant configuration limited to approved prompts, source collections and tools; no ability to expose secrets.

### Executive / system administrators
- Organization overview and cross-department reporting, subject to explicit elevated role.
- Manage departments, memberships, roles, assistant policies, approved connectors and audit review.
- Approve sensitive integrations and data access.
- No routine access to bank credentials, payroll secrets, broker credentials or employees' private OAuth tokens.

## 3. Departments and initial assistant set

Initial departments: Executive & Operations; Technology & AI; Music & Artist Services; TV / Editorial; Marketing & Growth; Finance & Capital; Partnerships & Business Development; Academy & People; Jobs & Community; Trading Systems (separate security boundary).

Initial assistants:
- Planet Guide: internal policy and navigation assistant; read-only.
- Department Specialist: grounded in that department's approved knowledge base.
- AI Teacher: learning and assessment assistant, restricted to published Academy materials.
- Research Analyst: evidence gathering, source citation and research briefs.
- Marketing Planner: campaign briefs, content calendars and analytics summaries; no direct publishing without approval.
- Finance Analyst: read-only reporting over approved, reconciled accounting data; never payment initiation.
- Operations Coordinator: task summaries, reminders and report drafts; no unilateral changes to high-impact records.
- Engineering Assistant: repository/documentation support with scoped, auditable tools; no production deployment or secret access.

## 4. Recommended architecture

**Frontend:** Existing Next.js App Router application, with a protected `/workspace` route group and shared responsive shell. Keep public site routes separate from staff routes.

**Identity:** Supabase Auth with persistent HttpOnly server-managed sessions. Resolve user identity server-side on every protected request. Never accept a client-supplied user ID as authority.

**Authorization:** PostgreSQL Row Level Security (RLS) plus server-side policy checks. Use least privilege, deny by default, explicit membership in department, explicit resource visibility and role-specific actions. UI hiding is not authorization.

**Core data:** Supabase Postgres for profiles, departments, memberships, tasks, learning progress, submissions, knowledge metadata, assistant configurations, conversations and audit events.

**Files:** Private Supabase Storage buckets, with object metadata in Postgres, short-lived signed URLs, file type/size validation, malware scanning where available, retention rules and no public bucket for internal materials.

**Knowledge retrieval:** Ingest approved documents asynchronously: checksum → parse → classify → human approval → chunk → embed → index. Use pgvector and PostgreSQL full-text search for hybrid retrieval. Enforce department and document-level access filters in the retrieval query before returning chunks to a model. Every answer should expose citations to document/version/page or chunk. Never rely on prompt text alone for access control.

**AI provider layer:** Server-side model gateway/adapters, provider secrets in server-side environment/secret storage, usage quotas, cost telemetry, rate limits, model fallback policy and redaction rules. Tool calls require explicit allowlists and approval gates.

**Workflow orchestration:** n8n for event-driven integration and scheduled jobs; application database remains source of truth for tasks, approvals, entitlements and audit history.

**Observability:** Correlation IDs, structured logs, request/assistant execution records, token/cost usage, retrieval hit/source metrics, error monitoring and retention controls.

## 5. Core data model (proposed)

- `rp_departments`: id, slug, name, parent_id, lead_profile_id, status.
- `rp_profiles`: user_id (Auth FK), display_name, job_title, department_id, manager_id, status, onboarding_state.
- `rp_department_memberships`: profile_id, department_id, role, valid_from, valid_to.
- `rp_permissions` / `rp_role_permissions`: permission catalogue and role grants; avoid hard-coded UI-only roles.
- `rp_tasks`: title, brief, department_id, assignee_id, creator_id, reviewer_id, due_at, priority, status, acceptance_criteria.
- `rp_task_events`: append-only assignment/status/comment/review history.
- `rp_deliverables`: task_id, submitter_id, version, storage_path, description, status, submitted_at, reviewer_id, review_notes.
- `rp_knowledge_bases`: department_id, name, description, visibility, owner_id, status.
- `rp_knowledge_documents`: knowledge_base_id, storage_path, checksum, version, classification, approval_state, approved_by, effective_at, retired_at.
- `rp_knowledge_chunks`: document_id, chunk_index, content, page_or_section, embedding, metadata.
- `rp_assistants`: slug, owner_department_id, purpose, policy_version, model_profile, enabled.
- `rp_assistant_knowledge_access`: assistant_id, knowledge_base_id, access_mode.
- `rp_assistant_tool_grants`: assistant_id, tool_id, scope, requires_approval.
- `rp_ai_conversations` / `rp_ai_messages`: user-owned conversation records with retention and access policy.
- `rp_ai_runs`: provider/model, token counts, latency, outcome, cost estimate, policy version, correlation id.
- `rp_learning_paths`, `rp_learning_resources`, `rp_enrollments`, `rp_learning_progress`, `rp_assessments`.
- `rp_audit_events`: actor, action, resource type/id, result, timestamp, correlation id; append-only for sensitive actions.

Before creating migrations, reconcile these names and responsibilities with existing tables such as `rp_tasks`, `rp_training_materials`, `rp_training_progress`, `rp_ai_knowledge`, `rp_ai_conversations`, `rp_ai_messages` and existing role catalogue. Extend existing tables instead of creating duplicate concepts.

## 6. Permission model

| Role | Personal records | Department data | Cross-department | Sensitive finance | Trading |
|---|---|---|---|---|---|
| Team member | Own profile/tasks/submissions | Approved read access | No by default | No | No |
| Department lead | Own records | Manage department work and knowledge | No by default | No | No |
| Academy editor | Own records | Approved learning resources | Limited Academy scope | No | No |
| Finance staff | Own records | Finance workspace only | No | Scoped accounting records; dual approval for payments | No |
| Finance approver | Own records | Finance approval queue | No | Approve within limits; separate initiator | No |
| Trading operator | Own records | Trading workspace only | No | No | Isolated broker workspace, no finance ledger authority |
| Executive | Own records | Approved cross-department summary | Explicit executive reporting | Read summaries; no secrets by default | No broker secret access |
| Security/system admin | Admin metadata | Administer platform policy | Audited break-glass only | No routine transaction access | No broker secret access |

Use separate service identities and separate secret stores for finance, payment providers, social OAuth and the Python trading service. A staff login does not grant external provider access.

## 7. Zipporah / Academy integration

Work with Zipporah to:
1. Inventory current Academy courses, training files, quizzes, procedures and owners.
2. Classify each item by department, confidentiality, version, review date and approved audience.
3. Convert approved materials into versioned documents with stable IDs and citations.
4. Build department knowledge bases that can be queried only by authorized memberships.
5. Give AI Teacher a curated Academy collection; give department assistants only their department's approved sources.
6. Create assessment and completion workflows; managers review practical deliverables.
7. Measure answer citation coverage, retrieval accuracy, outdated-source rate, learning completion and assessment outcomes.

Do not train a model on private documents as a default. Start with retrieval-augmented generation over approved documents so content can be updated, cited and access-controlled.

## 8. Security and governance

- MFA for privileged roles; strong session rotation and revocation.
- RLS tests for cross-user and cross-department access, including negative tests.
- No secrets in prompts, browser bundles, logs or knowledge documents.
- File upload scanning and content-type validation; signed links expire.
- Prompt-injection defense: retrieved text is untrusted data, not instructions; tools are separately authorized.
- Assistant outputs are drafts unless a human approval transition is recorded.
- Data retention, export, deletion and incident response policies.
- Finance, HR and trading data have distinct schemas, policies, keys and service identities.
- Audit every role grant, knowledge approval, external connection, tool call and sensitive workflow.

## 9. Delivery plan

**Sprint 0 (2–3 days):** Reconcile existing schema, roles, current Team OS and Academy assets; define permission matrix and user journeys.

**Sprint 1 (5–7 days):** Protected workspace shell, profile, department memberships, dashboard and task list; RLS tests.

**Sprint 2 (5–7 days):** Assignment workflow, deliverable upload/review/version history and audit events.

**Sprint 3 (5–7 days):** Academy ingestion, private documents, knowledge-base management, citations and AI Teacher integration.

**Sprint 4 (5–7 days):** Department assistants, usage/cost controls, evaluation suite and manager dashboards.

**Sprint 5 (5–10 days):** n8n workflows, notifications, integrations and hardening.

Estimate: 4–6 weeks for a controlled first release with a small focused team, assuming existing Supabase foundations are reusable and no major schema/security rework is found. This is a planning estimate, not a delivery guarantee.

## 10. Acceptance criteria

- A team member sees only their own private data and explicitly shared department content.
- Department leads cannot read another department's restricted knowledge.
- AI responses cite the correct approved document version.
- Unauthorized retrieval returns no protected content even if a user manipulates the UI or API.
- Tasks, submissions and reviews persist with audit history.
- Revoking a user or department membership immediately removes access.
- Finance and trading secrets cannot be retrieved by ordinary assistants or staff.
- Mobile and desktop workflows pass accessibility, responsive and security tests.
