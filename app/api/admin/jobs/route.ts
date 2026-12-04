import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/adminAuth';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ jobs: [], status: 'not_configured' }, { status: 503 });

  try {
    const jobs = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_jobs?select=id,title,company_name,description,category,employment_type,work_mode,location_text,application_url,source_name,source_url,external_id,status,created_at&status=eq.draft&order=created_at.desc&limit=100'
    );
    return NextResponse.json({ jobs, status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Admin jobs review queue failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load the job review queue.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Jobs database is not configured.' }, { status: 503 });

  let body: { id?: unknown; status?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const id = typeof body.id === 'string' ? body.id : '';
  const status = body.status;
  if (!UUID.test(id) || !['published', 'rejected', 'paused'].includes(String(status))) {
    return NextResponse.json({ error: 'A valid job ID and review decision are required.' }, { status: 400 });
  }

  try {
    const rows = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_jobs?id=eq.' + id + '&status=eq.draft',
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          status,
          published_at: status === 'published' ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        }),
      }
    );
    if (!rows[0]) return NextResponse.json({ error: 'Draft not found. It may already have been reviewed.' }, { status: 404 });
    return NextResponse.json({ ok: true, job: rows[0] });
  } catch (error) {
    console.error('Admin job review failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'The review decision could not be saved.' }, { status: 503 });
  }
}
