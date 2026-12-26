import { databaseTargetAllowed } from './deploymentDatabase.mjs';
const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, '');

// Prefer modern opaque secret keys. Keep the legacy service-role fallback during migration.
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const SUPABASE_SERVICE_ROLE_KEY = SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

// Prefer modern publishable keys. Keep the legacy anon fallback during migration.
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const SUPABASE_ANON_KEY = SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

function setApiKeyHeaders(headers: Headers, key: string) {
  headers.set('apikey', key);
  headers.set('Content-Type', 'application/json');

  // Opaque sb_* keys are API keys, not JWTs. Supabase expects them in apikey,
  // not Authorization: Bearer. Legacy anon/service_role keys remain JWTs.
  if (!key.startsWith('sb_')) {
    headers.set('Authorization', 'Bearer ' + key);
  }
}

export function hasSupabaseAdminConfig() {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY && databaseTargetAllowed(process.env));
}

export async function supabaseAdmin<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !databaseTargetAllowed(process.env)) {
    throw new Error('Supabase server configuration is missing');
  }
  const headers = new Headers(init.headers);
  setApiKeyHeaders(headers, SUPABASE_SERVICE_ROLE_KEY);
  const response = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    ...init,
    headers,
    cache: 'no-store',
  });
  const rawBody = await response.text();
  if (!response.ok) {
    throw new Error('Supabase request failed (' + response.status + '): ' + rawBody.slice(0, 300));
  }
  // PostgREST legitimately returns an empty body for 201/204 responses when
  // Prefer: return=minimal is used. Do not call response.json() on an empty body.
  if (!rawBody.trim()) return undefined as T;
  try {
    return JSON.parse(rawBody) as T;
  } catch {
    throw new Error('Supabase returned invalid JSON (' + response.status + ')');
  }
}

export function hasSupabasePublicConfig() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && databaseTargetAllowed(process.env));
}

/**
 * Read-only Supabase REST access for data explicitly published to anonymous users.
 * Database grants and RLS remain the authorization boundary. Never use this helper
 * for inserts, updates, deletes, administrator workflows, or private user data.
 */
export async function supabasePublic<T>(path: string): Promise<T> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !databaseTargetAllowed(process.env)) {
    throw new Error('Supabase public configuration is missing');
  }

  const headers = new Headers();
  setApiKeyHeaders(headers, SUPABASE_ANON_KEY);
  headers.set('Accept', 'application/json');

  const response = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    method: 'GET',
    headers,
    cache: 'no-store',
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error('Supabase public read failed (' + response.status + '): ' + detail.slice(0, 250));
  }

  return response.json() as Promise<T>;
}
