import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_STATUS = new Set(['active', 'suspended', 'closed']);

export async function POST(request: NextRequest) {
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity) return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 });
  if (!identity.roles.some((role) => role === 'administrator' || role === 'platform_owner')) {
    return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  }

  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: 'Studio administration is not configured.' }, { status: 503 });
  }

  let body: { studioId?: unknown; status?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 });
  }

  const studioId = typeof body.studioId === 'string' ? body.studioId.trim() : '';
  const status = typeof body.status === 'string' ? body.status : '';
  if (!UUID.test(studioId) || !ALLOWED_STATUS.has(status)) {
    return NextResponse.json({ error: 'A valid studio ID and moderation status are required.' }, { status: 400 });
  }

  try {
    const updated = await supabaseAdmin<Array<{ id: string; name: string; status: string; owner_user_id: string; updated_at: string }>>(
      `studios?id=eq.${studioId}&select=id,name,status,owner_user_id,updated_at`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
      },
    );

    if (!updated[0]) {
      return NextResponse.json({ error: 'Studio not found.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, studio: updated[0] });
  } catch (error) {
    console.error('Studio moderation failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'The studio status could not be updated.' }, { status: 503 });
  }
}
