import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REVIEW_ROLES = ['administrator','platform_owner','jobs_reviewer'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function reviewer(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !hasSupabaseAdminConfig()) return null;
  const roles = await supabaseAdmin<{role:string}[]>(`user_roles?user_id=eq.${userId}&select=role`);
  return roles.some((row) => REVIEW_ROLES.includes(row.role)) ? userId : null;
}

export async function GET(request: NextRequest) {
  const userId = await reviewer(request);
  if (!userId) return NextResponse.json({ error: 'Reviewer account required.' }, { status: 403 });
  try {
    const status = request.nextUrl.searchParams.get('status');
    const allowed = ['submitted','viewed','shortlisted','interview','offered','rejected'];
    const filter = status && allowed.includes(status) ? `&status=eq.${status}` : '';
    const applications = await supabaseAdmin<Record<string, unknown>[]>(
      `rp_job_applications?select=id,job_id,applicant_user_id,resume_id,resume_snapshot,cover_letter,status,submitted_at,updated_at&order=submitted_at.asc&limit=100${filter}`
    );
    const jobIds = [...new Set(applications.map((a) => String(a.job_id)))];
    const userIds = [...new Set(applications.map((a) => String(a.applicant_user_id)))];
    const [jobs, profiles] = await Promise.all([
      jobIds.length ? supabaseAdmin<Record<string, unknown>[]>(`rp_jobs?id=in.(${jobIds.join(',')})&select=id,title,company_name,location_text`) : Promise.resolve([]),
      userIds.length ? supabaseAdmin<Record<string, unknown>[]>(`rp_candidate_profiles?user_id=in.(${userIds.join(',')})&select=user_id,full_name,headline,location_text,skills`) : Promise.resolve([]),
    ]);
    const jobById = new Map(jobs.map((j) => [String(j.id), j]));
    const profileByUser = new Map(profiles.map((p) => [String(p.user_id), p]));
    return NextResponse.json({ applications: applications.map((a) => ({
      ...a, job: jobById.get(String(a.job_id)) ?? null,
      candidate: profileByUser.get(String(a.applicant_user_id)) ?? null,
    })) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Reviewer queue load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load the reviewer queue. Check the candidate and reviewer migrations.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const userId = await reviewer(request);
  if (!userId) return NextResponse.json({ error: 'Reviewer account required.' }, { status: 403 });
  let body: { applicationId?: unknown; status?: unknown; note?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }
  const applicationId = typeof body.applicationId === 'string' ? body.applicationId : '';
  const status = typeof body.status === 'string' ? body.status : '';
  const note = typeof body.note === 'string' ? body.note.trim().slice(0,2000) : '';
  if (!UUID.test(applicationId) || !['viewed','shortlisted','interview','offered','rejected'].includes(status)) {
    return NextResponse.json({ error: 'Choose a valid application and review status.' }, { status: 400 });
  }
  try {
    const rows = await supabaseAdmin<Record<string, unknown>[]>('rpc/rp_review_job_application', {
      method: 'POST',
      body: JSON.stringify({ p_application_id: applicationId, p_actor_user_id: userId, p_new_status: status, p_review_note: note || null }),
    });
    return NextResponse.json({ ok: true, application: rows });
  } catch (error) {
    const detail = error instanceof Error ? error.message : '';
    if (detail.includes('42501') || detail.includes('Reviewer permission')) return NextResponse.json({ error: 'Reviewer permission required.' }, { status: 403 });
    if (detail.includes('P0002') || detail.includes('Application not found')) return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    console.error('Application review failed:', detail);
    return NextResponse.json({ error: 'Could not update the application. Confirm the reviewer migration is applied.' }, { status: 503 });
  }
}
