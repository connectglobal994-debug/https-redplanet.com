import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';

function privateJson(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('Cache-Control', 'private, no-store, max-age=0');
  headers.set('Vary', 'Cookie, Authorization');
  return NextResponse.json(body, { ...init, headers });
}
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return privateJson({ error: 'Sign in to view your applications.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return privateJson({ error: 'Career services are not configured.' }, { status: 503 });
  try {
    const applications = await supabaseAdmin<Record<string, unknown>[]>(
      `rp_job_applications?applicant_user_id=eq.${userId}&select=id,job_id,status,submitted_at,updated_at,cover_letter&order=submitted_at.desc&limit=100`
    );
    const jobIds = [...new Set(applications.map((item) => String(item.job_id)))];
    if (!jobIds.length) return privateJson({ applications: [] });
    const jobs = await supabaseAdmin<Record<string, unknown>[]>(
      `rp_jobs?id=in.(${jobIds.join(',')})&select=id,title,company_name,location_text,work_mode,employment_type,application_url`
    );
    const jobById = new Map(jobs.map((job) => [String(job.id), job]));
    return privateJson({ applications: applications.map((item) => ({ ...item, job: jobById.get(String(item.job_id)) ?? null })) });
  } catch {
    console.error('Candidate applications load failed:');
    return privateJson({ error: 'Could not load your job applications.' }, { status: 503 });
  }
}
