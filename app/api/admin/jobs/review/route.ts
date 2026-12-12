import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasAnyRedPlanetRole } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REVIEW_ROLES = ['administrator', 'platform_owner', 'jobs_reviewer'] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  if (!(await hasAnyRedPlanetRole(request, REVIEW_ROLES))) {
    return NextResponse.json({ error: 'Jobs reviewer access is required.' }, { status: 403 });
  }
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: 'Job moderation is not configured.' }, { status: 503 });
  }

  try {
    const jobs = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_jobs?status=eq.draft'
      + '&select=id,title,company_name,description,category,employment_type,work_mode,location_text,country_code,salary_min,salary_max,salary_currency,salary_period,expires_at,created_by,source_name,source_url,application_url,external_id,created_at'
      + '&order=created_at.asc&limit=200'
    );
    const ownerIds = [...new Set(jobs.flatMap((job) =>
      typeof job.created_by === 'string' && job.created_by ? [job.created_by] : []
    ))];
    const employers = ownerIds.length
      ? await supabaseAdmin<Record<string, unknown>[]>(
          'job_employer_profiles?owner_user_id=in.(' + ownerIds.map(encodeURIComponent).join(',')
          + ')&select=owner_user_id,organization_name,website_url,contact_email,verification_status'
        )
      : [];
    const employerByOwner = new Map(employers.map((item) => [String(item.owner_user_id), item]));
    return NextResponse.json({
      jobs: jobs.map((job) => ({
        ...job,
        employer: employerByOwner.get(String(job.created_by)) ?? null,
      })),
    });
  } catch (error) {
    console.error('Employer job review queue failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load employer job drafts.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await hasAnyRedPlanetRole(request, REVIEW_ROLES))) {
    return NextResponse.json({ error: 'Jobs reviewer access is required.' }, { status: 403 });
  }
  const reviewerId = await getAuthenticatedUserId(request);
  if (!reviewerId) return NextResponse.json({ error: 'Sign in before reviewing job drafts.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: 'Job moderation is not configured.' }, { status: 503 });
  }

  let body: { jobId?: unknown; decision?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const jobId = typeof body.jobId === 'string' ? body.jobId : '';
  const decision = typeof body.decision === 'string' ? body.decision : '';
  if (!UUID.test(jobId) || !['publish', 'reject'].includes(decision)) {
    return NextResponse.json({ error: 'Choose a valid job draft and moderation decision.' }, { status: 400 });
  }

  try {
    const current = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_jobs?id=eq.' + encodeURIComponent(jobId)
      + '&status=eq.draft'
      + '&select=id,title,company_name,created_by,source_name,source_url,application_url&limit=1'
    );
    if (!current[0]) {
      return NextResponse.json({ error: 'This employer draft is no longer pending review.' }, { status: 404 });
    }

    if (decision === 'publish' && current[0].created_by) {
      const employerRows = await supabaseAdmin<Record<string, unknown>[]>(
        'job_employer_profiles?owner_user_id=eq.' + encodeURIComponent(String(current[0].created_by))
        + '&select=verification_status&limit=1'
      );
      if (employerRows[0]?.verification_status !== 'verified') {
        return NextResponse.json({
          error: 'The employer organization must be verified before this job can be published.',
        }, { status: 403 });
      }
    }

    // Third-party imports must retain a verifiable original source and direct HTTPS application destination.
    // Red Planet staff-created drafts use the separately authenticated admin posting route.
    if (decision === 'publish' && !current[0].created_by && String(current[0].source_name ?? '').trim() !== 'Red Planet') {
      let sourceIsSafe = false;
      let applicationIsSafe = false;
      try {
        sourceIsSafe = new URL(String(current[0].source_url ?? '')).protocol === 'https:';
        applicationIsSafe = new URL(String(current[0].application_url ?? '')).protocol === 'https:';
      } catch {
        sourceIsSafe = false;
        applicationIsSafe = false;
      }
      if (!sourceIsSafe || !applicationIsSafe) {
        return NextResponse.json({
          error: 'This imported listing needs a valid HTTPS source and application link before it can be published.',
        }, { status: 400 });
      }
    }

    const now = new Date().toISOString();
    const patch = {
      status: decision === 'publish' ? 'published' : 'rejected',
      published_at: decision === 'publish' ? now : null,
      reviewed_by: reviewerId,
      updated_at: now,
    };
    const updated = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_jobs?id=eq.' + encodeURIComponent(jobId) + '&status=eq.draft&created_by=not.is.null',
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(patch),
      }
    );
    if (!updated[0]) {
      return NextResponse.json({ error: 'The draft changed while it was being reviewed. Refresh the queue.' }, { status: 409 });
    }
    return NextResponse.json({
      ok: true,
      job: updated[0],
      message: decision === 'publish' ? 'The job is now published.' : 'The job draft was rejected.',
    });
  } catch (error) {
    console.error('Employer job moderation decision failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not save the job moderation decision.' }, { status: 503 });
  }
}
