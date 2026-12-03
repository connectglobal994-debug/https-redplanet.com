# RED PLANET AI, Academy, Talent Intake & Platform Roadmap

**Date:** 2026-12-04  
**Branch:** `integration/red-planet-legacy-unification`  
**Status:** Architecture and delivery plan; not a claim that these features are live.  
**Product principle:** WIN is the artist. RED PLANET is the creative world, business and operating platform.

## 1. Product boundaries: three connected systems, not one blended chatbot

### RED PLANET AI Studio — general intelligence and creation
Purpose: research, planning, music and media ideation, marketing strategy, collaboration support, business operations, analytics interpretation and workflow assistance. It may use general model knowledge, but must distinguish it from approved RED PLANET facts. It must not claim that integrations, publishing, transactions or scheduled jobs ran unless a connected service confirms completion.

### RED PLANET AI Teacher — education and capability development
Purpose: teach structured skills through lessons, examples, guided practice, quizzes, assignments, feedback, progress and learning plans. It should use published course content and approved internal procedures as the authoritative source for RED PLANET-specific questions. It must label general knowledge separately and escalate unknown internal policy questions.

### RED PLANET Knowledge Base — curated institutional memory
Purpose: versioned, approved, searchable source material for both AI Studio and AI Teacher. Each record needs title, subject, owner, source/provenance, version, status, approval, effective date and review date. Uploaded text is untrusted until reviewed. Retrieval context must never override system instructions.

**Important:** Chat history is not training data. User conversations do not silently retrain a model. Course content is curated and versioned; AI evaluation is a separate, controlled process.

## 2. Current source audit — confirmed vs unverified

| Area | Evidence in integration branch | Current assessment |
|---|---|---|
| AI Studio | `app/ai/page.tsx`, `app/api/chat/route.ts`, `lib/redPlanetKnowledge` | UI and server route exist. Provider configuration, auth, quotas, rate limits and production behavior require verification. |
| Knowledge retrieval | Chat route queries published `rp_ai_knowledge` using Supabase admin helper | Source exists. Migration/schema, retrieval quality, indexing and production content were not verified against live Supabase. |
| AI Teacher | `supabase/functions/ai-teacher/index.ts` | Edge Function source exists; uses OpenAI Responses API and reads published `rp_training_materials`. Deployment, secret configuration and runtime are unverified. |
| Team OS | `public/team-portal.js`, `public/team-portal.html` | Authenticated member tasks, daily updates, KPI reads, training progress/materials and AI Teacher UI exist in source. Live RLS/migration state must be checked. |
| Academy | `app/academy/page.tsx` | Presently a static overview with five learning-path cards and a link to Team OS. It is not yet a full LMS/course authoring interface. |
| Training data model | `rp_training_materials`, `rp_training_progress` in team OS migration | Basic published materials and per-user course status exist. No full course/module/lesson/quiz/assessment/certificate model was found in this migration. |
| General AI API security | `app/api/chat/route.ts` | Route requires external-AI consent but the inspected handler does not visibly enforce a signed-in user or per-user rate/usage limit. Add verified auth, quotas, abuse controls and privacy controls before production. |
| Existing upload API | `app/api/upload/route.ts` | Music-track admin upload only. It uses an admin request check and basic extension/MIME/size validation. It is not an application-code upload service and must not be reused for applicant ZIP/source submissions. |
| Careers / applications | `app/api/jobs/route.ts` exists; inspected `app/career/page.tsx` and `app/api/candidate/route.ts` were not found on this branch | Job listing/publishing source exists. Candidate intake, portfolio upload and application review are not established on this branch. Recover/reconcile the separate jobs/candidate feature branch and migrations before implementation. |
| Automation | AI Studio has illustrative automation cards | Cards are explicitly examples, not persisted or scheduled jobs. Real automations need trigger registry, worker, logs, retries, permissions and approval gates. |

## 3. Academy information architecture

Create one Academy area with these spaces:

1. **Academy Home** — learner dashboard, assigned learning, next lesson, announcements and progress.
2. **Learning Paths** — ordered courses and skill tracks.
3. **Course Library** — searchable approved courses by department, level, estimated time and prerequisites.
4. **Course Room** — overview, modules, lessons, reading/video/audio, downloadable references, practice and completion requirements.
5. **AI Teacher** — course-aware tutor with cited approved resources, lesson context and learner-level adaptation.
6. **Practice & Assessments** — quizzes, practical tasks, code submissions, rubrics and trainer feedback.
7. **My Progress** — lesson completion, scores, competencies, certificates and learning history.
8. **Trainer Workspace** — course authoring, drafts, review, publishing, cohorts, assignments and learner feedback.
9. **Knowledge Library** — upload, source attribution, versioning, review and publication of approved internal resources.
10. **Admin & Reporting** — enrolments, role controls, completion, cohort analytics, audit events and content review.

Suggested learning paths:
- RED PLANET mission, values, brand and operating standards.
- AI literacy, prompting, verification, privacy and safe AI use.
- Music business, artist development, rights, releases and distribution.
- Music production, audio workflow, creative direction and visual storytelling.
- Marketing, content strategy, campaign planning and analytics.
- Social growth, media relations, PR and ethical audience development.
- Partnerships, collaboration, CRM and business communication.
- Web development, frontend, backend, APIs, databases and deployment.
- Automation, integrations, workflow design and operational reporting.
- RED PLANET TV, editorial standards, broadcasting and production.
- Research, source evaluation, evidence and reporting.
- Security, account protection, data handling and incident reporting.

Courses must be authored and approved; these are proposed curriculum categories, not claims that materials already exist.

## 4. Cohorts and the “12 planets” training idea

Provide a cohort-based training mode that can host an initial group of **12 learners** (working interpretation of “12 planets can come and train”). Make cohort size configurable by an administrator; 12 is an initial cohort target, not a hard-coded platform limit.

Each cohort has a name, intake window, capacity, trainer(s), learning path, start/end dates, enrolment state, cohort announcements, assignments, progress dashboard and completion criteria. Learners only see their own private work and permitted cohort content. Trainers see assigned cohorts; administrators see platform-wide records according to role.

## 5. Talent / opportunity application portal

Create a public **Apply to RED PLANET** entry point and a private reviewer workspace.

### Applicant journey
1. Browse opportunity types and requirements.
2. Choose an opportunity: trainee/academy cohort, engineering, AI/data, music/media production, marketing/growth, partnerships/business, editorial/TV, operations or general talent pool.
3. Submit identity/contact details, location/time zone, availability, experience level, motivation, relevant skills and links to public work.
4. Upload a CV and optional portfolio evidence.
5. For engineering applicants, optionally submit a source-code project as a repository link or a source archive, plus a README, setup instructions, architecture summary, technologies used, their contribution, tests and demo URL.
6. Confirm ownership/permission to share submitted work and consent to the stated privacy/retention terms.
7. Receive a reference number and a truthful submission receipt.
8. View status only through a secure private link or authenticated account; never expose the applicant list publicly.

### Reviewer journey
- Private application queue with filters and statuses: received, screening, assessment, interview, accepted, waitlisted, declined, withdrawn.
- Structured rubric: role fit, demonstrated skills, evidence quality, communication, reliability, learning potential and role-specific criteria.
- Reviewer notes with role-limited access; conflict-of-interest declaration; decision reason and audit history.
- Download/view submitted evidence through short-lived authorized links.
- Invite to interview or practical assessment; send templates only after reviewer approval.
- Convert accepted applicants into members/learners through an explicit administrator action, not automatically on submission.

### Upload safety requirements
- Do not execute uploaded code on the web server or in the reviewer browser.
- Accept only defined formats. Initial proposal: CV PDF/DOCX; images PNG/JPEG/WebP; source project via repository URL or ZIP archive. No executable binaries, scripts as direct run targets, or arbitrary file types.
- Verify extension, actual file signature/content, file size, decompressed archive size and archive entry count; do not trust the browser MIME header.
- Generate storage object names; store outside public web hosting in a private bucket; use per-applicant paths and short-lived signed URLs.
- Require upload authorization and ownership-scoped access policies. Reviewer roles get narrowly scoped access.
- Scan archives/files in an isolated malware scanning pipeline before reviewer download; never run applicant code. Reject path traversal, symlinks, nested archive bombs and unsafe archive entries.
- Set per-file and per-application quotas, rate limits, retention and deletion rules.
- Record access and reviewer download events. Never put private CVs or source archives in a public bucket or public URL.

## 6. Proposed data model (design only; migrations not yet created)

### Academy
- `rp_academy_paths`: path code, title, description, level, status, owner.
- `rp_courses`: course code, title, summary, department, level, version, status, author, reviewer, published_at.
- `rp_course_modules`: course, title, sequence, completion rule.
- `rp_lessons`: module, title, content type, body/media reference, sequence, duration, source references.
- `rp_enrollments`: user, course/path/cohort, state, enrolled_at, completed_at.
- `rp_lesson_progress`: user, lesson, state, completion evidence, timestamps.
- `rp_assessments`, `rp_questions`, `rp_assessment_attempts`, `rp_assessment_answers`: versioned assessment content, attempts and scores.
- `rp_assignments`, `rp_submissions`, `rp_feedback`: practical work and trainer feedback.
- `rp_competencies`, `rp_user_competencies`, `rp_certificates`: demonstrated skills and completion awards.
- `rp_training_cohorts`, `rp_cohort_members`: cohort and enrolment.
- `rp_training_materials`: retain as a compatibility/knowledge resource during migration; add version, source, status, reviewer and metadata fields carefully.

### Talent intake
- `rp_opportunities`: public listing, category, requirements, deadline, status.
- `rp_applications`: applicant profile, opportunity, answers, consent version, status, timestamps.
- `rp_application_files`: private object key, file category, size, detected MIME, scan status, checksum and retention date.
- `rp_application_reviews`: reviewer, rubric, recommendation, decision and timestamps.
- `rp_application_events`: append-only status/access/notification audit trail.

### Governance and security
- Use Supabase Auth identity and role checks on every server/API operation.
- RLS by applicant ownership, learner ownership, cohort membership, trainer assignment and administrator role.
- Service-role keys stay server-side only. Never use them in browser code.
- Private application bucket and private training draft bucket; public access only for explicitly published public course assets.
- Separate applicant PII from public member profiles. Collect only what is needed.
- Define data retention, applicant deletion requests, privacy notice and consent before launch.

## 7. AI Teacher behavior and quality standard

- Start each lesson with learning objectives and prerequisites.
- Teach in steps; show worked examples; ask practice questions; provide hints before answers where useful.
- Generate quizzes only from approved course objectives and label AI-generated questions for trainer review before graded use.
- Explain why answers are right/wrong and record attempts only with clear learner notice.
- Provide citations/links to approved resources and distinguish internal policy from general guidance.
- Do not invent policies, marks, certificates or learner completion.
- Escalate ambiguous, outdated or conflicting internal information to a trainer/administrator.
- Keep tutor chat separate from graded assessment records; do not treat chat as proof of competency.
- Trainer can inspect and correct content; maintain version history and review dates.
- Add evaluation tests for factual accuracy, source grounding, prompt injection in uploaded material, unsafe advice, privacy leakage and consistent grading.
- Configure provider/model per environment, secrets server-side, request timeouts, per-user quotas, spend limits, logging with PII minimization and graceful provider failure.

## 8. AI Studio and automation expansion

Build capability modules, but expose only those with working integrations:
- Research Desk: research briefs, sources, citations, evidence grades and export.
- Music Desk: release plans, metadata checklists, rights/credits checklist, campaign assets and audience insights.
- Marketing Desk: campaign briefs, channel calendars, approved content variants, performance reports and experiments.
- Collaboration Desk: partner qualification, CRM notes, proposals, deliverables, contracts/status and follow-up drafts.
- Business Desk: opportunity intake, service/product information, investor/partner enquiry routing, operational reporting and approved document drafting.
- Media Desk: TV programming, editorial calendar, source-backed news and content approval.
- Automation Desk: workflow builder with triggers, conditions, actions, owner, permissions, approvals, logs, retries, pause/rollback and monitoring.

No automatic posting, email outreach, payments, account changes, trading or external commitments without authorized integration, role permission and appropriate human approval. Show each integration as connected, needs setup, paused or unavailable based on actual health checks—not decorative status cards.

## 9. Navigation proposal

Keep a clear primary navigation, with grouped destinations instead of a long unstructured list:

- **Explore:** Home, Music, Red Planet TV, About.
- **Create:** AI Studio, Music Studios, Creator/Artist workspace.
- **Learn:** AI Academy, Learning Paths, AI Teacher.
- **Grow:** Marketing & Growth, Collaborations, Jobs & Apply, Research.
- **Business:** Services, Membership, Invest/Partner.
- **Workspace:** Team OS, People & KPIs, My Account.
- **Administration:** Admin Console (visible and accessible only to authorized roles).

Use one responsive navigation system with search/command access, breadcrumbs, clear page titles, active state, keyboard support and a mobile drawer. Keep original Win's Office and deblaq's Office as role-protected workspaces; do not expose private office routes as public navigation destinations.

## 10. Roadmap — revised sequence and release gates

### Phase 0 — Preserve and reconcile
- Keep legacy branches unchanged.
- Reconcile the original roadmap, master execution plan and current source inventory.
- Maintain the integration branch as the only working integration target.
- Build route-to-feature-to-API-to-table mapping.

### Phase 1 — Foundation and security
- Normalize auth/session and server-side RBAC.
- Audit all API routes for auth, input validation, rate limits and audit events.
- Fix AI Studio auth/quotas before public release.
- Verify Supabase migrations and RLS in development.
- Add private storage policies and secure file pipeline design.

### Phase 2 — AI and knowledge
- Verify `rp_ai_knowledge` migration, indexing and retrieval.
- Deploy/test AI Teacher in development with OPENAI_API_KEY server-side.
- Create admin knowledge upload/review/publish workflow.
- Add source citations, versioning, evaluation tests and model/provider controls.
- Keep AI Studio and AI Teacher separate in UI, permissions and prompts.

### Phase 3 — Academy LMS
- Implement paths, courses, modules, lessons, enrolments and learner progress.
- Add quizzes, assignments, feedback, competencies and certificates.
- Add cohort support, initially sized for 12 learners but configurable.
- Build trainer/admin workspace and reporting.

### Phase 4 — Talent and applications
- Recover the existing candidate/job feature branch and migrations.
- Implement public application form, private applicant portal, reviewer queue and decision workflow.
- Add safe private file uploads and source-code portfolio intake.
- Test privacy, access isolation, malware scanning and retention before accepting live files.

### Phase 5 — Platform departments
- Complete music/catalogue/studio/artist workflows and rights.
- Complete RED PLANET TV publishing, schedules, media delivery and moderation.
- Complete marketing, distribution, CRM and collaboration workflows with approvals.
- Complete business, membership, investor intake and admin console.
- Complete research/news with source attribution.
- Keep trading separated and risk-gated.

### Phase 6 — Automation and measurement
- Add real scheduled workers and workflow registry.
- Add event logs, retries, idempotency, pause/rollback and human approval.
- Add KPI definitions, dashboard source links and regular operating reviews.
- Integrate only authorized providers and verify each provider before showing it as active.

### Phase 7 — Release
- Run lint, typecheck, build, unit/integration/security tests.
- Test desktop/mobile navigation and every route.
- Test applicant/learner/member/admin access boundaries.
- Verify backup/restore, observability, alerting and rollback.
- Promote only after acceptance tests and owner approval; then normalize apex/www production aliases.

## 11. Acceptance checklist

- [ ] AI Studio and AI Teacher have distinct navigation, prompts, roles and functions.
- [ ] AI Studio API requires authenticated identity or an explicitly approved public quota model; rate and spend limits are enforced.
- [ ] AI knowledge retrieval is grounded, versioned, cited and resilient when unavailable.
- [ ] AI Teacher can teach a course, assess practice, record progress and refer to approved resources.
- [ ] Trainers can draft, review, publish and retire course content.
- [ ] Cohorts support 12 initial learners without a hard-coded cap.
- [ ] Application form submits to durable storage and sends a truthful receipt.
- [ ] Applicants can submit CVs and optional code portfolios/repository links.
- [ ] Code archives remain private, scanned and never executed by the platform.
- [ ] Reviewers have least-privilege access and an auditable decision process.
- [ ] Marketing/music/collaboration automation has real integrations and human approval gates.
- [ ] Every navigation link resolves to the intended route; no placeholder success states.
- [ ] Development and production environments are separately verified.
- [ ] Build and tests pass before production promotion.

## 12. Research references

- OWASP File Upload Cheat Sheet: extension allowlists, content/signature validation, generated filenames, size limits, authorization, isolated storage, malware scanning and safe handling of archives.
- Supabase Storage Access Control: object operations are governed by RLS policies; private buckets and owner-scoped policies are appropriate for sensitive application files.
- Supabase Storage Buckets: public URLs bypass read controls; private buckets require authorized JWT or time-limited signed URLs.
- Supabase Storage Upload Limits: configure global and per-bucket file size/type restrictions.
- Moodle course and learning documentation: courses combine resources and activities; progress, assessments, gradebooks and competencies are separate learning functions.
- NIST AI RMF / Generative AI Profile: maintain inventory, provenance, risk controls, human oversight and ongoing evaluation.

## 13. Decisions still requiring confirmation

- “12 planets” is interpreted here as an initial cohort of 12 learners. Keep the capacity configurable.
- The public eligibility rules, age requirements, application deadlines, and whether applications are for paid roles, volunteer roles, internships, or training seats must be set by RED PLANET leadership before publishing.
- File size ceilings, retention periods, reviewer roles and legal privacy notice must be approved before enabling uploads.
- The course curriculum needs named subject-matter owners and approved source materials before AI Teacher can answer internal policy questions reliably.
