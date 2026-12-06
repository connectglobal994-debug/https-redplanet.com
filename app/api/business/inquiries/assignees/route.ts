import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRedPlanetRole } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STAFF = ['administrator', 'platform_owner', 'department_manager', 'support_agent'] as const;

export async function GET(request: NextRequest) {
  if (!(await hasAnyRedPlanetRole(request, STAFF))) {
    return NextResponse.json({ error: 'Staff access is required.' }, { status: 403 });
  }
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Staff directory is not configured.' }, { status: 503 });
  try {
    const roles = await supabaseAdmin<Array<{ user_id: string; role: string }>>(
      'user_roles?role=in.(administrator,platform_owner,department_manager,support_agent)&select=user_id,role&limit=250',
    );
    const ids = [...new Set(roles.map((item) => item.user_id))];
    if (!ids.length) return NextResponse.json({ staff: [] }, { headers: { 'Cache-Control': 'private, no-store' } });
    const profiles = await supabaseAdmin<Array<{ id: string; display_name: string | null }>>(
      'profiles?id=in.(' + ids.map(encodeURIComponent).join(',') + ')&select=id,display_name&limit=250',
    );
    const names = new Map(profiles.map((profile) => [profile.id, profile.display_name]));
    const staff = ids.map((id) => ({
      id,
      name: names.get(id) || 'Staff member',
      roles: [...new Set(roles.filter((item) => item.user_id === id).map((item) => item.role))],
    }));
    return NextResponse.json({ staff }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Business enquiry staff directory failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Staff directory could not be loaded.' }, { status: 503 });
  }
}
