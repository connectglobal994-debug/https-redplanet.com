import 'server-only';

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, '');
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export function hasSupabaseAdminConfig() {
  return Boolean(SUPABASE_URL && SUPABASE_SECRET_KEY);
}

/**
 * Server-only Supabase REST client for privileged operations.
 * Modern sb_secret_* keys are opaque API keys, not JWTs, and are sent only as apikey.
 * Legacy service_role JWTs remain supported during migration.
 */
export async function supabaseAdmin<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error('Supabase server configuration is missing');
  }

  const headers = new Headers(init.headers);
  headers.set('apikey', SUPABASE_SECRET_KEY);
  if (!SUPABASE_SECRET_KEY.startsWith('sb_')) {
    headers.set('Authorization', 'Bearer ' + SUPABASE_SECRET_KEY);
  }
  headers.set('Content-Type', 'application/json');

  const response = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    ...init,
    headers,
    cache: 'no-store',
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error('Supabase request failed (' + response.status + '): ' + detail.slice(0, 300));
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
