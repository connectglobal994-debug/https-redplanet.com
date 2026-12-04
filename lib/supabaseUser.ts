import { NextRequest } from 'next/server';

const SUPABASE_URL = process.env.SUPABASE_URL?.endsWith('/') ? process.env.SUPABASE_URL.slice(0, -1) : process.env.SUPABASE_URL;
const SUPABASE_PUBLIC_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLIC_KEY;
const ACCESS_COOKIE = 'rp_access_token';

export function getSupabaseAccessToken(request: NextRequest): string | null {
  const authorization = request.headers.get('authorization');
  const bearer = authorization && authorization.slice(0, 7).toLowerCase() === 'bearer '
    ? authorization.slice(7).trim()
    : null;
  return bearer || request.cookies.get(ACCESS_COOKIE)?.value || null;
}

export async function getAuthenticatedUserId(request: NextRequest): Promise<string | null> {
  const token = getSupabaseAccessToken(request);
  if (!token || !SUPABASE_URL || !SUPABASE_PUBLIC_KEY) return null;
  try {
    const response = await fetch(SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: SUPABASE_PUBLIC_KEY, Authorization: 'Bearer ' + token },
      cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const user = await response.json() as { id?: unknown };
    return typeof user.id === 'string' ? user.id : null;
  } catch { return null; }
}

/**
 * Execute a Supabase REST request in the current member's session.
 * Postgres grants and RLS remain the authorization boundary.
 */
export async function supabaseUser<T>(request: NextRequest, path: string, init: RequestInit = {}): Promise<T> {
  const token = getSupabaseAccessToken(request);
  if (!token || !SUPABASE_URL || !SUPABASE_PUBLIC_KEY) throw new Error('A valid member session is required.');
  const headers = new Headers(init.headers);
  headers.set('apikey', SUPABASE_PUBLIC_KEY);
  headers.set('Authorization', 'Bearer ' + token);
  if (init.body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  headers.set('Accept', 'application/json');
  const response = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    ...init, headers, cache: 'no-store', signal: init.signal ?? AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error('Supabase member request failed (' + response.status + '): ' + detail.slice(0, 300));
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
