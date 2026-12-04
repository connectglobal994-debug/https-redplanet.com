import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/adminAuth';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ inquiries: [], status: 'not_configured' }, { status: 503 });
  try {
    const inquiries = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_business_service_inquiries?select=id,service_id,full_name,email,organization,phone,country,message,budget_range,desired_start,status,admin_notes,created_at,updated_at&order=created_at.desc&limit=100'
    );
    return NextResponse.json({ inquiries, status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Business enquiry admin queue failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load business enquiries.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Business enquiry service is not configured.' }, { status: 503 });
  let body: { id?: unknown; status?: unknown; adminNotes?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON request is required.' }, { status: 400 }); }

  const id = typeof body.id === 'string' ? body.id : '';
  const status = String(body.status ?? '');
  const allowed = ['new','qualified','discovery_scheduled','proposal_sent','won','lost','spam'];
  if (!UUID.test(id) || !allowed.includes(status)) {
    return NextResponse.json({ error: 'A valid enquiry ID and pipeline status are required.' }, { status: 400 });
  }

  try {
    const rows = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_business_service_inquiries?id=eq.' + id,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          status,
          admin_notes: typeof body.adminNotes === 'string' ? body.adminNotes.trim().slice(0, 4000) : null,
          updated_at: new Date().toISOString(),
        }),
      }
    );
    if (!rows[0]) return NextResponse.json({ error: 'Enquiry not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, inquiry: rows[0] });
  } catch (error) {
    console.error('Business enquiry update failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not update this enquiry.' }, { status: 503 });
  }
}
