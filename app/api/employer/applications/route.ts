import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view applicants.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Employer application services are not configured.' }, { status: 503 });

  try {
    const profiles = await supabaseAdmin<Record<string, unknown>[]>(
      'job_employer_profiles?owner_user_id=eq.' + encodeURIComponent(userId)
      + '&select=verification_status&limit=1'
    );
    if (profiles[0]?.verification_status !== 'verified') {
      return NextResponse.json({ error: 'Only verified employers can access applicant details.' }, { status: 403 });
    }

    const jobs = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_jobs?created_by=eq.' + encodeURIComponent(userId) + '&select=id,title,company_name,status&limit=100'
    );
    const jobIds = jobs.map((job) => String(job.id));
    if (!jobIds.length) return NextResponse.json({ applications: [] });

    const applications = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_job_applications?job_id=in.(' + jobIds.map(encodeURIComponent).join(',') + ')'
      + '&select=id,job_id,applicant_user_id,status,submitted_at,updated_at,cover_letter,resume_snapshot'
      + '&order=submitted_at.desc&limit=250'
    );
    const userIds = [...new Set(applications.map((item) => String(item.applicant_user_id)))];
    const profilesByUser = userIds.length
      ? await supabaseAdmin<Record<string, unknown>[]>(
          'rp_candidate_profiles?user_id=in.(' + userIds.map(encodeURIComponent).join(',') + ')'
          + '&select=user_id,full_name,headline,location_text,skills,linkedin_url,portfolio_url'
        )
      : [];
    const jobById = new Map(jobs.map((job) => [String(job.id), job]));
    const candidateById = new Map(profilesByUser.map((profile) => [String(profile.user_id), profile]));

    return NextResponse.json({
      applications: applications.map((application) => ({
        ...application,
        job: jobById.get(String(application.job_id)) ?? null,
        candidate: candidateById.get(String(application.applicant_user_id)) ?? null,
      })),
    });
  } catch (error) {
    console.error('Employer applications load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load applicants for your organization.' }, { status: 503 });
  }
}
