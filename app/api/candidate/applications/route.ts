import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view your applications.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Career services are not configured.' }, { status: 503 });

  try {
    const applications = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_job_applications?applicant_user_id=eq.' + encodeURIComponent(userId)
      + '&select=id,job_id,status,submitted_at,updated_at,cover_letter&order=submitted_at.desc&limit=100'
    );
    if (!applications.length) return NextResponse.json({ applications: [] });

    const jobIds = [...new Set(applications.map((item) => String(item.job_id)))];
    const applicationIds = applications.map((item) => String(item.id));
    const [jobs, reviews] = await Promise.all([
      supabaseAdmin<Record<string, unknown>[]>(
        'rp_jobs?id=in.(' + jobIds.map(encodeURIComponent).join(',')
        + ')&select=id,title,company_name,location_text,work_mode,employment_type,application_url,source_name'
      ),
      supabaseAdmin<Record<string, unknown>[]>(
        'rp_job_application_reviews?application_id=in.(' + applicationIds.map(encodeURIComponent).join(',')
        + ')&select=id,application_id,new_status,created_at&order=created_at.asc'
      ),
    ]);

    const jobById = new Map(jobs.map((job) => [String(job.id), job]));
    const reviewsByApplication = new Map<string, Record<string, unknown>[]>();
    for (const review of reviews) {
      const key = String(review.application_id);
      const current = reviewsByApplication.get(key) ?? [];
      current.push(review);
      reviewsByApplication.set(key, current);
    }

    return NextResponse.json({
      applications: applications.map((item) => ({
        ...item,
        job: jobById.get(String(item.job_id)) ?? null,
        history: reviewsByApplication.get(String(item.id)) ?? [],
      })),
    });
  } catch (error) {
    console.error('Candidate applications load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load your job applications.' }, { status: 503 });
  }
}
