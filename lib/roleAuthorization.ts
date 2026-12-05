import { NextRequest } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, '');
const SUPABASE_PUBLIC_KEY = process.env.SUPABASE_PUBLISHABLE_KEY
  || process.env.SUPABASE_PUBLIC_KEY
  || process.env.SUPABASE_ANON_KEY;

export type RedPlanetRole =
  | 'member' | 'artist' | 'producer' | 'label' | 'collaborator'
  | 'editor' | 'moderator' | 'finance_operator' | 'administrator'
  | 'platform_owner' | 'department_manager' | 'studio_owner'
  | 'studio_manager' | 'tv_producer' | 'jobs_reviewer'
  | 'support_agent' | 'marketing_manager' | 'research_manager' | 'social_manager';

function getAccessToken(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  return authorization?.match(/^Bearer\\s+(.+)$/i)?.[1]
    ?? request.cookies.get('rp_access_token')?.value
    ?? null;
}

export async function getVerifiedRedPlanetRoles(request: NextRequest): Promise<{ userId: string; roles: RedPlanetRole[] } | null> {
  const userId = await getAuthenticatedUserId(request);
  const accessToken = getAccessToken(request);
  if (!userId || !UUID.test(userId) || !accessToken || !SUPABASE_URL || !SUPABASE_PUBLIC_KEY) return null;

  try {
    // Read only this authenticated user's roles. Supabase RLS remains in force;
    // no service-role key or client-supplied role claim is used for authorization.
    const response = await fetch(
      SUPABASE_URL + '/rest/v1/user_roles?user_id=eq.' + encodeURIComponent(userId) + '&select=role&limit=50',
      {
        headers: {
          apikey: SUPABASE_PUBLIC_KEY,
          Authorization: 'Bearer ' + accessToken,
          Accept: 'application/json',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) return null;
    const rows = await response.json() as Array<{ role?: unknown }>;
    const allowed = new Set<RedPlanetRole>([
      'member','artist','producer','label','collaborator','editor','moderator',
      'finance_operator','administrator','platform_owner','department_manager',
      'studio_owner','studio_manager','tv_producer','jobs_reviewer','support_agent',
      'marketing_manager','research_manager','social_manager',
    ]);
    const roles = [...new Set(rows
      .map((row) => row.role)
      .filter((role): role is RedPlanetRole => typeof role === 'string' && allowed.has(role as RedPlanetRole)))];
    return { userId, roles: roles.length ? roles : ['member'] };
  } catch (error) {
    console.error('RED PLANET role verification failed:', error instanceof Error ? error.message : 'unknown error');
    return null;
  }
}

export async function hasAnyRedPlanetRole(request: NextRequest, required: readonly RedPlanetRole[]): Promise<boolean> {
  const identity = await getVerifiedRedPlanetRoles(request);
  return Boolean(identity && identity.roles.some((role) => required.includes(role)));
}
