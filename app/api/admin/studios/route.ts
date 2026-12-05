import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRedPlanetRole } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!(await hasAnyRedPlanetRole(request, ['administrator', 'platform_owner']))) {
    return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  }

  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: 'Studio administration is not configured.' }, { status: 503 });
  }

  try {
    const studios = await supabaseAdmin<Array<{
      id: string;
      name: string;
      status: string;
      owner_user_id: string;
      updated_at: string;
    }>>(
      'studios?select=id,name,status,owner_user_id,updated_at&order=updated_at.desc&limit=100',
    );

    return NextResponse.json({ studios });
  } catch (error) {
    console.error('Studio administration list failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Studio applications could not be loaded.' }, { status: 503 });
  }
}
