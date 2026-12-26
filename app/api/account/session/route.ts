import { NextRequest, NextResponse } from 'next/server.js';
import { databaseTargetAllowed } from '../../../../lib/deploymentDatabase.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const accessCookie = 'rp_access_token';
const refreshCookie = 'rp_refresh_token';
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

function sameOriginMutation(request: NextRequest) {
  const origin = request.headers.get('origin');
  return request.headers.get('sec-fetch-site') !== 'cross-site' && (!origin || origin === new URL(request.url).origin);
}

function validUser(value: unknown): value is { id: string; email?: string } {
  return value !== null && typeof value === 'object' && typeof (value as {id?: unknown}).id === 'string' && (value as {id: string}).id.length > 0;
}

function privateJson(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
  headers.set('Pragma', 'no-cache');
  headers.set('Vary', 'Cookie');
  return NextResponse.json(body, { ...init, headers });
}


function setSessionCookies(response: NextResponse, accessToken: string, refreshToken: string, expiresIn: number) {
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
  response.cookies.set(accessCookie, accessToken, { ...options, maxAge: Math.max(0, Math.min(Number.isFinite(expiresIn) ? Math.floor(expiresIn) : 3600, 3600)) });
  response.cookies.set(refreshCookie, refreshToken, { ...options, maxAge: REFRESH_MAX_AGE });
}

function clearSessionCookies(response: NextResponse) {
  const options = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', maxAge: 0 };
  response.cookies.set(accessCookie, '', options);
  response.cookies.set(refreshCookie, '', options);
}

type SessionBody = {
  email?: unknown;
  password?: unknown;
  accessToken?: unknown;
  refreshToken?: unknown;
  expiresIn?: unknown;
};

/**
 * Supports both account flows:
 * - The Next.js account page sends email/password.
 * - The legacy static account page sends an existing Supabase access/refresh
 *   token pair after signInWithPassword().
 *
 * Existing tokens are verified with Supabase Auth before they are placed in
 * HttpOnly cookies. Client-provided user IDs or metadata are never trusted.
 */
export async function POST(request: NextRequest) {
  if (!databaseTargetAllowed(process.env, new URL(request.url).hostname)) return privateJson({ error: 'Production account configuration is not ready.' }, { status: 503 });
  if (!sameOriginMutation(request)) return privateJson({ error: 'Cross-origin account request rejected.' }, { status: 403 });
  const url = baseUrl();
  const key = publicKey();
  if (!url || !key) {
    return privateJson({ error: 'Account authentication is not configured.' }, { status: 503 });
  }

  let body: SessionBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected object');
    body = parsed as SessionBody;
  }
  catch { return privateJson({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const suppliedAccessToken = typeof body.accessToken === 'string' ? body.accessToken.trim() : '';
  const suppliedRefreshToken = typeof body.refreshToken === 'string' ? body.refreshToken.trim() : '';

  if (suppliedAccessToken || suppliedRefreshToken) {
    if (!suppliedAccessToken || !suppliedRefreshToken
      || suppliedAccessToken.length > 8192 || suppliedRefreshToken.length > 8192) {
      return privateJson({ error: 'Your sign-in session is incomplete. Please sign in again.' }, { status: 400 });
    }

    try {
      const verified = await fetch(`${url}/auth/v1/user`, {
        headers: { apikey: key, Authorization: `Bearer ${suppliedAccessToken}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!verified.ok) {
        return privateJson({ error: 'Your existing account session could not be verified. Please sign in again.' }, { status: 401 });
      }

      const user = await verified.json() as { id?: unknown; email?: unknown };
      if (!validUser(user)) {
        return privateJson({ error: 'Your existing account session is invalid. Please sign in again.' }, { status: 401 });
      }

      const expiresIn = typeof body.expiresIn === 'number' && Number.isFinite(body.expiresIn)
        ? body.expiresIn
        : 3600;
      const response = privateJson({
        ok: true,
        user: {
          id: user.id,
          email: typeof user.email === 'string' ? user.email : undefined,
        },
      });
      setSessionCookies(response, suppliedAccessToken, suppliedRefreshToken, expiresIn);
      return response;
    } catch {
      return privateJson({ error: 'Account service is temporarily unavailable.' }, { status: 502 });
    }
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length === 0 || password.length > 128) {
    return privateJson({ error: 'Enter a valid email and password.' }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    const data = await upstream.json() as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id?: string };
      msg?: string;
      message?: string;
      error_description?: string;
      error_code?: string;
      code?: string;
    };
    if (!upstream.ok || typeof data?.access_token !== 'string' || !data.access_token || typeof data?.refresh_token !== 'string' || !data.refresh_token || !validUser(data?.user)) {
      const status = upstream.status === 429 ? 429 : upstream.status >= 500 ? 502 : 401;
      const code = data?.error_code || data?.code;
      const unconfirmed = code === 'email_not_confirmed';
      return privateJson({ error: unconfirmed ? 'Your email is not confirmed. Request a new confirmation link.' : status === 429 ? 'Too many attempts. Try again later.' : status === 502 ? 'Account service is temporarily unavailable.' : 'Sign-in failed. Check your credentials and email verification.', ...(unconfirmed ? { code: 'email_not_confirmed' } : {}) }, { status });
    }
    const response = privateJson({ ok: true, user: { id: data.user?.id } });
    setSessionCookies(response, data.access_token, data.refresh_token, data.expires_in ?? 3600);
    return response;
  } catch {
    return privateJson({ error: 'Account service is temporarily unavailable.' }, { status: 502 });
  }
}

export async function GET(request: NextRequest) {
  if (!databaseTargetAllowed(process.env, new URL(request.url).hostname)) return privateJson({ error: 'Production account configuration is not ready.' }, { status: 503 });
  const token = request.cookies.get(accessCookie)?.value;
  const refreshToken = request.cookies.get(refreshCookie)?.value;
  if (!baseUrl() || !publicKey()) return privateJson({ authenticated: false }, { status: 200 });

  const readUser = async (access: string) => {
    const response = await fetch(`${baseUrl()}/auth/v1/user`, {
      headers: { apikey: publicKey()!, Authorization: `Bearer ${access}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    return await response.json() as { id?: string; email?: string };
  };

  try {
    if (token) {
      const user = await readUser(token);
      if (validUser(user)) return privateJson({ authenticated: true, user: { id: user.id, email: user.email } });
    }
    if (refreshToken) {
      const refreshed = await fetch(`${baseUrl()}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: publicKey()! },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      const data = await refreshed.json() as { access_token?: string; refresh_token?: string; expires_in?: number; user?: { id?: string; email?: string } };
      if (refreshed.ok && typeof data?.access_token === 'string' && data.access_token && typeof data?.refresh_token === 'string' && data.refresh_token && validUser(data?.user)) {
        const response = privateJson({ authenticated: true, user: { id: data.user?.id, email: data.user?.email } });
        setSessionCookies(response, data.access_token, data.refresh_token, data.expires_in ?? 3600);
        return response;
      }
    }
    const response = privateJson({ authenticated: false }, { status: 200 });
    clearSessionCookies(response);
    return response;
  } catch {
    return privateJson({ authenticated: false }, { status: 200 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!sameOriginMutation(request)) return privateJson({ error: 'Cross-origin account request rejected.' }, { status: 403 });
  const token = request.cookies.get(accessCookie)?.value;
  const url = baseUrl();
  const key = publicKey();
  if (token && url && key && databaseTargetAllowed(process.env, new URL(request.url).hostname)) {
    await fetch(`${url}/auth/v1/logout`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    }).catch(() => undefined);
  }
  const response = privateJson({ ok: true });
  clearSessionCookies(response);
  return response;
}
