import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REVIEW_STATUSES = new Set(['viewed','shortlisted','interview','offered','rejected']);

export async function PATCH(request: NextRequest, context: { params: Promise<{ applicationId: string }> }) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to update an application.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Employer application services are not configured.' }, { status: 503 });

  const { applicationId } = await context.params;
  if (!UUID.test(applicationId)) return NextResponse.json({ error: 'Invalid application identifier.' }, { status: 400 });

  let body: { status?: unknown; note?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }
  const nextStatus = typeof body.status === 'string' ? body.status : '';
  const reviewNote = typeof body.note === 'string' ? body.note.trim().slice(0, 2000) : '';
  if (!REVIEW_STATUSES.has(nextStatus)) {
    return NextResponse.json({ error: 'Choose a valid review status.' }, { status: 400 });
  }

  try {
    const employers = await supabaseAdmin<Record<string, unknown>[]>(
      'job_employer_profiles?owner_user_id=eq.' + encodeURIComponent(userId)
      + '&select=verification_status&limit=1'
    );
    if (employers[0]?.verification_status !== 'verified') {
      return NextResponse.json({ error: 'A verified employer account is required.' }, { status: 403 });
    }

    const applications = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_job_applications?id=eq.' + encodeURIComponent(applicationId)
      + '&select=id,job_id,status&limit=1'
    );
    const application = applications[0];
    if (!application) return NextResponse.json({ error: 'Application not found.' }, { status: 404 });

    const ownedJobs = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_jobs?id=eq.' + encodeURIComponent(String(application.job_id))
      + '&created_by=eq.' + encodeURIComponent(userId) + '&select=id&limit=1'
    );
    if (!ownedJobs[0]) return NextResponse.json({ error: 'You do not manage this job.' }, { status: 403 });

    const previousStatus = String(application.status);
    if (previousStatus === nextStatus) return NextResponse.json({ ok: true, unchanged: true });
    const updated = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_job_applications?id=eq.' + encodeURIComponent(applicationId),
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ status: nextStatus, updated_at: new Date().toISOString() }),
      }
    );

    let historyRecorded = false;
    try {
      await supabaseAdmin<Record<string, unknown>[]>('rp_job_application_reviews', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          application_id: applicationId,
          actor_user_id: userId,
          previous_status: previousStatus,
          new_status: nextStatus,
          review_note: reviewNote || null,
        }),
      });
      historyRecorded = true;
    } catch (historyError) {
      console.error('Employer application status audit insert failed:', historyError instanceof Error ? historyError.message : 'unknown error');
    }

    return NextResponse.json({
      ok: true,
      application: updated[0] ?? { ...application, status: nextStatus },
      historyRecorded,
    });
  } catch (error) {
    console.error('Employer application status update failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not update this application.' }, { status: 503 });
  }
}
