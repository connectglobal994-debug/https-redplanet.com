import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) {
    return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 });
  }

  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: 'Studio administration is not configured.' }, { status: 503 });
  }

  try {
    const roles = await supabaseAdmin<Array<{ role: string }>>(
      `user_roles?user_id=eq.${encodeURIComponent(userId)}&role=in.(administrator,platform_owner)&select=role&limit=1`,
    );
    if (!roles.length) {
      return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
    }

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
