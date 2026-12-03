# RED PLANET consistency pass — 4 December 2026

**Working branch:** `integration/red-planet-legacy-unification`  
**Scope:** Source-level cross-check of routes, API contracts, database schema references and security gates.  
**Release state:** Integration-only. No production promotion, DNS edit, or live database mutation.

## Confirmed defects corrected

### 1. Job search could bypass the expiry filter
The jobs API originally set a PostgREST `and` filter for unexpired jobs, then replaced it with an `or` filter when a search query was supplied. As a result, a search could return expired listings. The query now combines the expiry condition and search condition inside one `and` expression, so text search and expiry filtering both apply.

File: `app/api/jobs/route.ts`.

### 2. AI Studio API accepted requests without a signed-in account
The UI required explicit external-AI consent, but the server route did not verify the caller's Red Planet identity. The API now validates the Supabase session through the shared `getAuthenticatedUserId` helper and returns HTTP 401 to unauthenticated callers before processing messages or contacting external providers.

File: `app/api/chat/route.ts`.

## Cross-check findings

### Candidate applications
- Candidate profile and CV API fields match the candidate migration's profile/resume columns.
- Application submission checks published and unexpired jobs, prevents duplicate applications, requires a candidate profile and primary CV, and stores a CV snapshot.
- Applicant history is scoped by authenticated user ID.
- The migration includes reviewer-readable RLS for administrator, moderator and editor roles.
- A complete role-authenticated reviewer queue, status transition API and application audit history are still missing. Do not treat hiring review as complete.

### AI knowledge
- The knowledge API writes fields that exist in `202611220003_ai_knowledge.sql`.
- Published status is used by retrieval; the AI API retrieves only published records.
- Knowledge is retrieval context, not model fine-tuning.
- Database migration application, content population and runtime retrieval remain unverified.

### AI Teacher and Academy
- AI Teacher is a separate authenticated Supabase Edge Function.
- Team OS uses `rp_training_materials` and `rp_training_progress`; the current Academy page is an overview, not a complete LMS.
- Full course/module/lesson/assessment/cohort functionality remains to be implemented and tested.
- Edge Function deployment and provider secrets remain unverified.

### Integrations and honest status
- Social platform catalog statuses are explicitly setup-required/planned; social queue submission is an approval queue, not automatic publishing.
- Track upload returns a message that external distribution is not configured.
- Trading workspace API explicitly reports execution unavailable and saves demo preferences only.
- These are correctly distinguished from live external integrations in the inspected routes.

## Remaining release blockers

1. Implement reviewer queue, status transitions and append-only review audit events using Supabase-authenticated role checks (not the legacy shared password session).
2. Add persistent, enforceable per-user and per-IP AI rate limits, usage quotas and provider spend controls. Authentication alone is not a complete abuse-control system.
3. Complete Academy course, lesson, assessment, assignment, cohort and progress model/UI.
4. Verify every migration against the development project's migration history and test the relevant RLS policies using separate learner, applicant, reviewer and administrator accounts.
5. Add secure private upload handling for CV files and code archives only after signature validation, quotas, archive safety checks, malware scanning, private-bucket policies and retention rules are implemented.
6. Verify every internal navigation destination and every public API/page journey on the preview deployment.
7. Run repository lint, typecheck, production build and focused API/database tests. A Vercel deployment marked READY confirms deployment/build status only; it does not establish database connectivity or user-journey correctness.
8. Confirm environment variables and provider health in development without exposing secrets; do not copy production secrets into preview.
9. Recheck the www/apex alias target and release routing only after acceptance tests and owner approval.

## Verification boundaries

No Supabase SQL was run and no live migration was applied during this pass. No provider keys, OAuth grants, email delivery, social publishing, payments, broker execution, DNS or production aliases were changed. The fixes above are committed to the integration branch; the remaining items are explicitly open rather than being represented as completed.


## Additional implementation committed on 4 December

### Reviewer workflow source implementation
- Added `rp_job_application_reviews` and the transactional `rp_review_job_application` database function.
- Added a reviewer API that requires a signed-in Supabase user with one of `administrator`, `platform_owner`, or `jobs_reviewer`.
- Added a private reviewer page at `/admin/career/applications`.
- The database function validates reviewer role, locks the application row, validates workflow state, updates status and records previous/new status plus internal note in one transaction.
- The reviewer migration must be applied to development before the queue can operate. The workflow has not been exercised against live applicant records.

### Academy foundation source implementation
- Added course, module, lesson, cohort, enrollment and lesson-progress tables with role-aware RLS.
- Cohort capacity is configurable; the initial 12-seat cohort is a cohort value, not a platform-wide limit.
- Added a transactional enrollment function that locks the cohort and enforces its configured capacity.
- The migration is source code only until applied to the development database. Full course authoring, lesson delivery, assessments, certificates and progress dashboards still require UI/API implementation.

### Latest build verification
- Vercel deployment for commit `1b68365cc5bd8a338c45b16e4ae294b89326bfd3` reached READY. The production build compiled successfully, TypeScript completed, and 35 static pages were generated.
- A newer deployment is running for Academy/reviewer changes; its final result must be checked before those changes are called build-verified.


## Follow-on implementation pass — Academy and AI controls

The integration branch now also contains:

- Academy authenticated API at `app/api/academy/route.ts` for course creation, module and lesson creation, publishing, cohort creation, self-enrollment, and learner progress.
- Learner and manager workspace at `/academy/learn`, linked from the Academy landing page.
- Academy visibility hardening migration `202612040003_academy_visibility_hardening.sql`: learners cannot read lessons from unpublished courses; open cohorts are discoverable.
- Enrollment API compatibility migration `202612040004_academy_enrollment_api_fix.sql`: the server-verified service-role path is distinguished from direct self-enrollment.
- AI Studio per-user atomic minute/day quotas migration `202612040005_ai_studio_usage_quotas.sql`, enforced in `app/api/chat/route.ts`. Current limits are 12 requests per minute and 150 per day per account. The API fails closed if quota enforcement is unavailable.
- Academy migration sequence now includes the original learning foundation plus the two hardening migrations.

Verification boundary:
- The latest Vercel preview build is being checked after these changes. An earlier build exposed two TypeScript strict-null errors in Academy ordering; those have been corrected.
- These migrations have not been applied to Supabase. The database project and real reviewer/learner test accounts are not accessible through the current connected tools, so database execution, RLS behavior, reviewer role behavior and live AI quota behavior remain unverified.
- No production deployment, production DNS, or production database change has been made.
