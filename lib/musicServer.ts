import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

const URL = process.env.SUPABASE_URL?.replace(/\/$/, '');
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

export type MusicSession = { userId: string; token: string; url: string; key: string };
export type MusicSessionResult = { session: MusicSession } | { response: NextResponse };

export async function requireMusicSession(request: NextRequest): Promise<MusicSessionResult> {
  const userId = await getAuthenticatedUserId(request);
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
    ?? request.cookies.get('rp_access_token')?.value ?? null;
  if (!userId || !token) {
    return { response: NextResponse.json({ error: 'Sign in with your RED PLANET account to use the Music workspace.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } }) };
  }
  if (!URL || !KEY) {
    return { response: NextResponse.json({ error: 'Music workspace configuration is incomplete.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }) };
  }
  return { session: { userId, token, url: URL, key: KEY } };
}

export async function musicUserRest<T>(
  session: MusicSession,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('apikey', session.key);
  headers.set('Authorization', 'Bearer ' + session.token);
  headers.set('Accept', 'application/json');
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');
  const response = await fetch(session.url + '/rest/v1/' + path, {
    ...init,
    headers,
    cache: 'no-store',
    signal: init.signal ?? AbortSignal.timeout(10000),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error('Music data request failed (' + response.status + '): ' + raw.slice(0, 240));
  return (raw ? JSON.parse(raw) : undefined) as T;
}

export function musicError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function validTrackRef(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length >= 1
    && value.trim().length <= 100 && /^[A-Za-z0-9_-]+$/.test(value.trim());
}
