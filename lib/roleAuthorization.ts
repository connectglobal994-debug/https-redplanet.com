import { NextRequest } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type RedPlanetRole =
  | 'member' | 'artist' | 'producer' | 'label' | 'collaborator'
  | 'editor' | 'moderator' | 'finance_operator' | 'administrator'
  | 'platform_owner' | 'department_manager' | 'studio_owner'
  | 'studio_manager' | 'tv_producer' | 'jobs_reviewer'
  | 'support_agent' | 'marketing_manager' | 'research_manager' | 'social_manager';

export async function getVerifiedRedPlanetRoles(request: NextRequest): Promise<{ userId: string; roles: RedPlanetRole[] } | null> {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId) || !hasSupabaseAdminConfig()) return null;

  try {
    // The identity comes from Supabase Auth, never from a request body or client role claim.
    const rows = await supabaseAdmin<Array<{ role: string }>>(
      `user_roles?user_id=eq.${encodeURIComponent(userId)}&select=role&limit=50`,
    );
    const allowed = new Set<RedPlanetRole>([
      'member','artist','producer','label','collaborator','editor','moderator',
      'finance_operator','administrator','platform_owner','department_manager',
      'studio_owner','studio_manager','tv_producer','jobs_reviewer','support_agent',
      'marketing_manager','research_manager','social_manager',
    ]);
    const roles = [...new Set(rows.map((row) => row.role).filter((role): role is RedPlanetRole => allowed.has(role as RedPlanetRole)))];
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
