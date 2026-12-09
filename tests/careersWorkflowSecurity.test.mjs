import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const employerJobs = readFileSync(new URL('../app/api/employer/jobs/route.ts', import.meta.url), 'utf8');
const moderation = readFileSync(new URL('../app/api/admin/jobs/review/route.ts', import.meta.url), 'utf8');
const candidateApps = readFileSync(new URL('../app/api/candidate/applications/route.ts', import.meta.url), 'utf8');
const applicationsUi = readFileSync(new URL('../app/career/applications/page.tsx', import.meta.url), 'utf8');

test('employer listings are restricted to verified organizations and start as drafts', () => {
  assert.match(employerJobs, /verification_status !== 'verified'/);
  assert.match(employerJobs, /status:\s*'draft'/);
  assert.match(employerJobs, /created_by:\s*auth\.userId/);
});

test('staff job moderation checks a reviewer role and only updates pending employer drafts', () => {
  assert.match(moderation, /hasAnyRedPlanetRole\(request, REVIEW_ROLES\)/);
  assert.match(moderation, /status=eq\.draft&created_by=not\.is\.null/);
  assert.match(moderation, /verification_status !== 'verified'/);
  assert.match(moderation, /reviewed_by:\s*reviewerId/);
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
