import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view connected social accounts.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Social connections are not configured.' }, { status: 503 });
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity) return NextResponse.json({ error: 'Account roles could not be verified.' }, { status: 503 });
  const canManageDepartment = identity.roles.some((role) => ['social_manager', 'marketing_manager', 'administrator', 'platform_owner'].includes(role));
  try {
    const ownerFilter = canManageDepartment ? '' : 'owner_user_id=eq.' + encodeURIComponent(userId) + '&';
    const accounts = await supabaseAdmin<Record<string, unknown>[]>(
      `social_channels?${ownerFilter}select=id,platform,account_label,status,scopes,connected_at,created_at&order=created_at.desc`
    );
    return NextResponse.json({ accounts });
  } catch (error) {
    console.error('Social connection list failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load connected accounts.' }, { status: 503 });
  }
}
