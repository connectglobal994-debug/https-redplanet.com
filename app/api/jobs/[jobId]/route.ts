import { NextRequest, NextResponse } from 'next/server';
import { hasSupabasePublicConfig, supabasePublic } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, context: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await context.params;
  if (!UUID.test(jobId)) return NextResponse.json({ error: 'Invalid job identifier.' }, { status: 400 });
  if (!hasSupabasePublicConfig()) return NextResponse.json({ error: 'Jobs are not configured.' }, { status: 503 });

  try {
    const rows = await supabasePublic<Record<string, unknown>[]>(
      'rp_jobs?id=eq.' + encodeURIComponent(jobId)
      + '&select=id,title,company_name,description,category,employment_type,work_mode,location_text,country_code,salary_min,salary_max,salary_currency,salary_period,application_url,source_name,source_url,published_at,expires_at&limit=1'
    );
    if (!rows[0]) return NextResponse.json({ error: 'This opportunity is no longer available.' }, { status: 404 });
    return NextResponse.json({ job: rows[0] });
  } catch (error) {
    console.error('Job detail load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'The job details could not be loaded.' }, { status: 503 });
  }
}
