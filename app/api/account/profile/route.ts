import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

function getAccessToken(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  return authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
    ?? request.cookies.get('rp_access_token')?.value
    ?? null;
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function profileRequest<T>(
  url: string,
  key: string,
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('apikey', key);
  headers.set('Authorization', 'Bearer ' + token);
  headers.set('Accept', 'application/json');
  if (init.body) headers.set('Content-Type', 'application/json');

  const response = await fetch(url + '/rest/v1/' + path, {
    ...init,
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  const raw = await response.text();
  if (!response.ok) {
    throw new Error('Profile service failed (' + response.status + '): ' + raw.slice(0, 180));
  }
  return (raw ? JSON.parse(raw) : undefined) as T;
}

type ProfileRow = {
  id: string;
  display_name: string | null;
  country_code: string | null;
};

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  const token = getAccessToken(request);
  const url = baseUrl();
  const key = publicKey();
  if (!userId || !token) return jsonError('Sign in to view your profile.', 401);
  if (!url || !key) return jsonError('Profile service is not configured.', 503);

  try {
    const path = 'profiles?select=id,display_name,country_code&id=eq.' + encodeURIComponent(userId) + '&limit=1';
    let rows = await profileRequest<ProfileRow[]>(url, key, token, path);
    if (!rows[0]) {
      // Create only the signed-in user's own profile. RLS verifies id = auth.uid().
      try {
        rows = await profileRequest<ProfileRow[]>(url, key, token, 'profiles', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ id: userId }),
        });
      } catch {
        // A concurrent first-page load may have created it; read once more.
        rows = await profileRequest<ProfileRow[]>(url, key, token, path);
      }
    }
    if (!rows[0]) return jsonError('Your profile could not be created.', 503);
    return NextResponse.json({ profile: rows[0] }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    console.error('Account profile read failed:');
    return jsonError('Could not load your profile. Your sign-in is still active.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  const token = getAccessToken(request);
  const url = baseUrl();
  const key = publicKey();
  if (!userId || !token) return jsonError('Sign in to update your profile.', 401);
  if (!url || !key) return jsonError('Profile service is not configured.', 503);

  let body: { displayName?: unknown; countryCode?: unknown };
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected object');
    body = parsed as typeof body;
  }
  catch { return jsonError('A valid JSON body is required.', 400); }

  const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
  const countryCode = typeof body.countryCode === 'string' ? body.countryCode.trim().toUpperCase() : '';
  if (displayName.length < 2 || displayName.length > 100) {
    return jsonError('Display name must be between 2 and 100 characters.', 400);
  }
  if (countryCode && !/^[A-Z]{2}$/.test(countryCode)) {
    return jsonError('Country code must be two letters, for example KE.', 400);
  }

  try {
    const rows = await profileRequest<ProfileRow[]>(
      url, key, token,
      'profiles?id=eq.' + encodeURIComponent(userId),
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          display_name: displayName,
          country_code: countryCode || null,
          updated_at: new Date().toISOString(),
        }),
      },
    );
    if (!rows[0]) return jsonError('Your profile was not found. Refresh the page and try again.', 404);
    return NextResponse.json({ ok: true, profile: rows[0] }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    console.error('Account profile update failed:');
    return jsonError('Could not save your profile. Your sign-in is still active.', 503);
  }
}
