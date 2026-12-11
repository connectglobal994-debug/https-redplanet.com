import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasAnyRedPlanetRole } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STAFF_ROLES = ['administrator', 'platform_owner', 'jobs_reviewer'] as const;

export async function GET(request: NextRequest) {
  if (!(await hasAnyRedPlanetRole(request, STAFF_ROLES))) {
    return NextResponse.json({ error: 'Jobs reviewer access is required.' }, { status: 403 });
  }
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Employer review is not configured.' }, { status: 503 });
  try {
    const profiles = await supabaseAdmin<Record<string, unknown>[]>(
      'job_employer_profiles?select=id,owner_user_id,organization_name,website_url,contact_email,verification_status,created_at&order=created_at.desc&limit=200'
    );
    return NextResponse.json({ employers: profiles });
  } catch (error) {
    console.error('Employer review queue load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load the employer review queue.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await hasAnyRedPlanetRole(request, STAFF_ROLES))) {
    return NextResponse.json({ error: 'Jobs reviewer access is required.' }, { status: 403 });
  }
  const actorUserId = await getAuthenticatedUserId(request);
  if (!actorUserId) return NextResponse.json({ error: 'Sign in before reviewing employers.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Employer review is not configured.' }, { status: 503 });

  let body: { employerId?: unknown; decision?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }
  const employerId = typeof body.employerId === 'string' ? body.employerId : '';
  const decision = typeof body.decision === 'string' ? body.decision : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(employerId)
    || !['verified','rejected'].includes(decision)) {
    return NextResponse.json({ error: 'Choose a valid employer and verification decision.' }, { status: 400 });
  }

  try {
    const current = await supabaseAdmin<Record<string, unknown>[]>(
      'job_employer_profiles?id=eq.' + encodeURIComponent(employerId) + '&select=id,verification_status&limit=1'
    );
    if (!current[0]) return NextResponse.json({ error: 'Employer profile not found.' }, { status: 404 });
    if (current[0].verification_status !== 'pending') {
      return NextResponse.json({ error: 'Only pending employer profiles can be reviewed.' }, { status: 409 });
    }
    const rows = await supabaseAdmin<Record<string, unknown>[]>(
      'job_employer_profiles?id=eq.' + encodeURIComponent(employerId),
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          verification_status: decision,
          verified_by: actorUserId,
          verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      }
    );
    return NextResponse.json({ ok: true, employer: rows[0] ?? null });
  } catch (error) {
    console.error('Employer verification decision failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not save the employer decision.' }, { status: 503 });
  }
}
