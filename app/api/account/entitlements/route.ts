import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig } from '@/lib/supabaseAdmin';
import { resolveMembershipEntitlement } from '@/lib/membershipEntitlements';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) {
    return NextResponse.json({ error: 'Sign in to view your membership.' }, { status: 401 });
  }
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: 'Membership service is not configured.' }, { status: 503 });
  }

  try {
    const entitlement = await resolveMembershipEntitlement(userId);
    return NextResponse.json(entitlement, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Membership entitlement resolution failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json(
      { error: 'Membership status could not be verified. Premium access remains unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
}
