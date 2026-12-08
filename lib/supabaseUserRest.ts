import { NextRequest } from 'next/server';

function getAccessToken(request: NextRequest): string | null {
  const authorization = request.headers.get('authorization');
  return authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
    ?? request.cookies.get('rp_access_token')?.value
    ?? null;
}

/** Performs a user-JWT Supabase REST request. RLS remains the data boundary. */
export async function supabaseUserRest<T>(
  request: NextRequest,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const token = getAccessToken(request);
  if (!url || !key || !token) throw new Error('The signed-in database session is not available.');

  const headers = new Headers(init.headers);
  headers.set('apikey', key);
  headers.set('Authorization', 'Bearer ' + token);
  headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(url + '/rest/v1/' + path, {
    ...init,
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error('User database request failed (' + response.status + '): ' + detail.slice(0, 180));
  }
  if (response.status === 204) return undefined as T;
  const raw = await response.text();
  return (raw ? JSON.parse(raw) : undefined) as T;
}
