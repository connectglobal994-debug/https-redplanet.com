import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ACCESS_COOKIE = 'rp_access_token';
const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

function privateJson(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
  headers.set('Pragma', 'no-cache');
  headers.set('Vary', 'Cookie');
  return NextResponse.json(body, { ...init, headers });
}


type AuthUser = { id?: string; email?: string };
type RoleRow = { role?: string };

const KNOWN_ROLES = new Set([
  'member', 'artist', 'producer', 'label', 'collaborator', 'editor', 'moderator',
  'finance_operator', 'administrator', 'platform_owner', 'department_manager',
  'studio_owner', 'studio_manager', 'tv_producer', 'jobs_reviewer',
  'support_agent', 'marketing_manager', 'research_manager', 'social_manager',
]);

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  const url = baseUrl();
  const key = publicKey();
  if (!token) return privateJson({ authenticated: false, roles: [], permissions: [] }, { status: 401 });
  if (!url || !key) return privateJson({ error: 'Identity service is not configured.' }, { status: 503 });

  try {
    const authResponse = await fetch(url + '/auth/v1/user', {
      headers: { apikey: key, Authorization: 'Bearer ' + token },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!authResponse.ok) return privateJson({ authenticated: false, roles: [], permissions: [] }, { status: 401 });
    const user = await authResponse.json() as AuthUser;
    if (!user.id) return privateJson({ authenticated: false, roles: [], permissions: [] }, { status: 401 });

    // Query roles using the user's own JWT. RLS limits this read to the user's
    // own assignments (or an administrator), so this endpoint never elevates access.
    const rolesResponse = await fetch(
      url + '/rest/v1/user_roles?select=role&user_id=eq.' + encodeURIComponent(user.id),
      {
        headers: { apikey: key, Authorization: 'Bearer ' + token, Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!rolesResponse.ok) {
      console.error('Identity role lookup failed:', rolesResponse.status);
      return privateJson({ error: 'Role lookup is temporarily unavailable.' }, { status: 503 });
    }
    const rows = await rolesResponse.json() as RoleRow[];
    const roles = [...new Set(rows.map((row) => row.role).filter((role): role is string => typeof role === 'string' && KNOWN_ROLES.has(role)))];
    if (roles.length === 0) roles.push('member');

    const permissions = [
      ...(roles.some((role) => ['administrator', 'platform_owner'].includes(role)) ? ['control_center:admin', 'users:manage', 'roles:manage', 'platform:configure'] : []),
      ...(roles.some((role) => ['administrator', 'platform_owner', 'department_manager'].includes(role)) ? ['departments:manage'] : []),
      ...(roles.some((role) => ['administrator', 'platform_owner', 'finance_operator'].includes(role)) ? ['finance:read'] : []),
      ...(roles.some((role) => ['administrator', 'platform_owner', 'jobs_reviewer'].includes(role)) ? ['jobs:review'] : []),
      ...(roles.some((role) => ['administrator', 'platform_owner', 'tv_producer', 'editor'].includes(role)) ? ['media:publish'] : []),
    ];

    return privateJson({
      authenticated: true,
      user: { id: user.id, email: user.email ?? null },
      roles,
      permissions,
      isAdministrator: roles.some((role) => ['administrator', 'platform_owner'].includes(role)),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return privateJson({ error: 'Identity service is temporarily unavailable.' }, { status: 503 });
  }
}
