import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const employerJobs = readFileSync(new URL('../app/api/employer/jobs/route.ts', import.meta.url), 'utf8');
const moderation = readFileSync(new URL('../app/api/admin/jobs/review/route.ts', import.meta.url), 'utf8');
const ingestion = readFileSync(new URL('../app/api/jobs/ingest/route.ts', import.meta.url), 'utf8');
const reviewPage = readFileSync(new URL('../app/admin/jobs/review/page.tsx', import.meta.url), 'utf8');
const candidateApps = readFileSync(new URL('../app/api/candidate/applications/route.ts', import.meta.url), 'utf8');
const applicationsUi = readFileSync(new URL('../app/career/applications/page.tsx', import.meta.url), 'utf8');

test('employer listings are restricted to verified organizations and start as drafts', () => {
  assert.match(employerJobs, /verification_status !== 'verified'/);
  assert.match(employerJobs, /status:\s*'draft'/);
  assert.match(employerJobs, /created_by:\s*auth\.userId/);
});

test('staff job moderation checks a reviewer role and includes employer and imported drafts', () => {
  assert.match(moderation, /hasAnyRedPlanetRole\(request, REVIEW_ROLES\)/);
  assert.match(moderation, /rp_jobs\?status=eq\.draft/);
  assert.doesNotMatch(moderation, /status=eq\.draft&created_by=not\.is\.null/);
  assert.match(moderation, /verification_status !== 'verified'/);
  assert.match(moderation, /source_url/);
  assert.match(moderation, /application_url/);
  assert.match(moderation, /protocol === 'https:'/);
  assert.match(moderation, /reviewed_by:\s*reviewerId/);
});

test('third-party job imports wait in drafts without downgrading existing published listings', () => {
  assert.match(ingestion, /database's draft default/);
  assert.doesNotMatch(ingestion, /status:\s*'published'/);
  assert.doesNotMatch(ingestion, /published_at:\s*job\.pubDate/);
  assert.match(ingestion, /resolution=merge-duplicates,return=minimal/);
});

test('job moderation UI displays the original source and validates links before approval', () => {
  assert.match(reviewPage, /Jobs awaiting review/);
  assert.match(reviewPage, /Open original listing/);
  assert.match(reviewPage, /Check application destination/);
  assert.match(reviewPage, /canApprove\(job\)/);
});

test('candidate application history is scoped to the authenticated applicant', () => {
  assert.match(candidateApps, /getAuthenticatedUserId\(request\)/);
  assert.match(candidateApps, /applicant_user_id=eq\./);
  assert.match(candidateApps, /rp_job_application_reviews/);
});

test('candidate tracking page presents the status history rather than another candidate record', () => {
  assert.match(applicationsUi, /Application timeline/);
  assert.match(applicationsUi, /application\.history/);
  assert.match(applicationsUi, /\/api\/candidate\/applications/);
});
