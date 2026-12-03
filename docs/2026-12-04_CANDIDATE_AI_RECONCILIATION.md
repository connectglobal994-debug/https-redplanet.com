# RED PLANET candidate and AI knowledge reconciliation — 4 December 2026

**Branch reviewed:** `integration/red-planet-legacy-unification`  
**Purpose:** Correct and extend the earlier source inventory after discovering that the candidate workflow had already been restored into the integration branch.  
**Important:** This is a source-code audit only. It does not prove that Supabase migrations, storage buckets, secrets, or Edge Functions are live in the development or production project.

## 1. Candidate/jobs functionality found in the integration branch

The candidate feature is already present; it does not need to be rebuilt from zero.

Confirmed source files:
- `app/jobs/page.tsx` — jobs listing page.
- `app/jobs/[jobId]/apply/page.tsx` — authenticated application page; submits an optional cover letter to the job application API and expects a saved primary CV.
- `app/career/profile/page.tsx` — candidate profile and structured CV editor.
- `app/career/applications/page.tsx` — applicant's own application history and status display.
- `app/api/candidate/resume/route.ts` — authenticated GET/PUT for candidate profile and primary CV.
- `app/api/candidate/applications/route.ts` — authenticated GET for the current applicant's applications.
- `app/api/jobs/[jobId]/apply/route.ts` — verifies signed-in user, published/unexpired job, existing duplicate application, candidate profile and primary CV; stores a snapshot of the CV with the application.
- `app/api/jobs/route.ts` — public published-job listing and administrator job publishing.
- `supabase/migrations/202611220001_jobs_platform.sql` — jobs platform schema.
- `supabase/migrations/202611220002_candidate_careers.sql` — candidate profiles, structured CVs and job applications, ownership/reviewer RLS policies.

The candidate migration creates:
- `rp_candidate_profiles`
- `rp_resumes`
- `rp_job_applications`

The application flow is account-based. Applicants must sign in, save a profile and primary CV, then submit against a published job. A CV snapshot is stored at submission time. Duplicate applications for the same job/user are prevented by a unique constraint.

## 2. Candidate workflow gaps still open

The current code audit did **not** find a complete reviewer/admin application-management workspace or a reviewer API to move application statuses. The applicant can read their own application history, but the full internal hiring workflow described in the roadmap is not yet established.

The current CV editor stores structured CV JSON in the database. No secure CV file upload or private source-code archive upload pipeline was found in the inspected candidate routes. Do not advertise ZIP/code uploads or CV document uploads as available until private storage, RLS, content validation, malware scanning, quotas, retention and reviewer-only access are implemented and tested.

Next engineering steps:
1. Build a role-protected reviewer queue and a narrowly scoped reviewer API for status changes and notes.
2. Add an audit trail for every review decision and status transition.
3. Add applicant notification only after a real notification provider and consent controls are configured.
4. Keep code portfolios as repository links initially; enable archive uploads only after the secure file pipeline is complete.
5. Test applicant A cannot read applicant B's profile, CV or application; verify reviewer and administrator access separately.

## 3. AI knowledge migration found

The integration branch contains `supabase/migrations/202611220003_ai_knowledge.sql`.

It creates `public.rp_ai_knowledge` with title, body, category, tags, source/provenance fields, rights basis, draft/published/archived status, search vector and creator/reviewer metadata. It maintains a PostgreSQL full-text search vector through a trigger and creates GIN/status indexes. RLS permits public/authenticated reads of published knowledge and role-based reads for administrators/editors; writes are reserved for the service role in the migration's grants.

The AI Studio route retrieves up to four published knowledge records using full-text search. This is retrieval of curated reference material, not model fine-tuning.

**Still unverified:** whether this migration has been applied to Supabase project `jizyoxviuaegmihezaih`, whether the table contains approved records, whether the service-role environment variables are configured, and whether retrieval works against the live development environment.

## 4. AI Studio security gate

The inspected `app/api/chat/route.ts` checks that the caller accepted the external-AI processing notice and validates message payloads. It does not visibly call the shared authenticated-user helper or enforce a durable per-user quota/rate limit. Do not expose this endpoint as an unrestricted public service. Add authenticated identity or an explicitly approved anonymous quota design, provider spend limits, abuse controls and privacy-safe usage records before production.

AI Teacher remains a separate Supabase Edge Function at `supabase/functions/ai-teacher/index.ts`. It verifies the user's Supabase session and reads published `rp_training_materials`; its live deployment and `OPENAI_API_KEY` secret remain unverified.

## 5. Revised delivery sequence

1. Preserve the existing candidate profile, CV and application code; do not duplicate it.
2. Build reviewer workflow and audit events; test access boundaries.
3. Verify candidate/jobs and AI knowledge migrations in the development database using migration history and safe SQL checks.
4. Harden AI Studio authentication, quotas and abuse controls.
5. Complete Academy LMS tables and interfaces (courses, modules, lessons, enrolments, assessments, assignments, progress and cohorts).
6. Deploy and test AI Teacher in development with server-side secrets and approved course materials.
7. Design and implement private upload/scanning only after the security controls are ready.
8. Run lint, typecheck, build and automated route/security tests on the integration branch.
9. Validate desktop/mobile routes and role-based user journeys on the preview deployment.
10. Only then prepare a production release and domain-alias correction plan. No production promotion, DNS change or live database mutation is authorized by this audit.

## 6. Source links

- [Candidate application page](https://github.com/connectglobal994-debug/https-redplanet.com/blob/integration/red-planet-legacy-unification/app/jobs/%5BjobId%5D/apply/page.tsx)
- [Candidate profile/CV API](https://github.com/connectglobal994-debug/https-redplanet.com/blob/integration/red-planet-legacy-unification/app/api/candidate/resume/route.ts)
- [Job application API](https://github.com/connectglobal994-debug/https-redplanet.com/blob/integration/red-planet-legacy-unification/app/api/jobs/%5BjobId%5D/apply/route.ts)
- [Candidate careers migration](https://github.com/connectglobal994-debug/https-redplanet.com/blob/integration/red-planet-legacy-unification/supabase/migrations/202611220002_candidate_careers.sql)
- [AI knowledge migration](https://github.com/connectglobal994-debug/https-redplanet.com/blob/integration/red-planet-legacy-unification/supabase/migrations/202611220003_ai_knowledge.sql)
- [AI Studio API](https://github.com/connectglobal994-debug/https-redplanet.com/blob/integration/red-planet-legacy-unification/app/api/chat/route.ts)
- [AI Teacher function](https://github.com/connectglobal994-debug/https-redplanet.com/blob/integration/red-planet-legacy-unification/supabase/functions/ai-teacher/index.ts)
