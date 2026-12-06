import { NextRequest, NextResponse } from 'next/server.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const accessCookie = 'rp_access_token';
const refreshCookie = 'rp_refresh_token';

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
  response.cookies.set(accessCookie, accessToken, { ...options, maxAge: Math.max(60, Math.min(expiresIn, 3600)) });
  response.cookies.set(refreshCookie, refreshToken, { ...options, maxAge: 60 * 60 * 24 * 365 });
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
  const url = baseUrl();
  const key = publicKey();
  if (!url || !key) {
    return privateJson({ error: 'Account authentication is not configured.' }, { status: 503 });
  }

  let body: SessionBody;
  try { body = await request.json() as SessionBody; }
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
      if (typeof user.id !== 'string') {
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
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
    return privateJson({ error: 'Enter a valid email and a password of at least 8 characters.' }, { status: 400 });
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
    };
    if (!upstream.ok || !data.access_token || !data.refresh_token) {
      return privateJson({
        error: data.error_description || data.msg || data.message || 'Sign-in failed. Check your credentials and email verification.',
      }, { status: 401 });
    }
    const response = privateJson({ ok: true, user: { id: data.user?.id } });
    setSessionCookies(response, data.access_token, data.refresh_token, data.expires_in ?? 3600);
    return response;
  } catch {
    return privateJson({ error: 'Account service is temporarily unavailable.' }, { status: 502 });
  }
}

export async function GET(request: NextRequest) {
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
      if (user) return privateJson({ authenticated: true, user: { id: user.id, email: user.email } });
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
      if (refreshed.ok && data.access_token && data.refresh_token) {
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
  const token = request.cookies.get(accessCookie)?.value;
  const url = baseUrl();
  const key = publicKey();
  if (token && url && key) {
    await fetch(`${url}/auth/v1/logout`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }).catch(() => undefined);
  }
  const response = privateJson({ ok: true });
  clearSessionCookies(response);
  return response;
}
