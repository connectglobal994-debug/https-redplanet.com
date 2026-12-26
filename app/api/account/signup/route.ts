import { NextRequest, NextResponse } from 'next/server.js';
import { databaseTargetAllowed } from '../../../../lib/deploymentDatabase.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function privateJson(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('Cache-Control', 'private, no-store, max-age=0');
  headers.set('Vary', 'Cookie');
  return NextResponse.json(body, { ...init, headers });
}

function confirmationUrl(): string | null {
  // Never use a caller-supplied origin or arbitrary redirect destination.
  const configured = process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL
    ? 'https://' + process.env.VERCEL_URL
    : process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV !== 'preview'
      ? 'https://www.xxxredplanet.com' : process.env.NEXT_PUBLIC_SITE_URL || '';
  try {
    const target = new URL(configured);
    if (target.protocol !== 'https:' || target.username || target.password) return null;
    return new URL('/account', target.origin).href;
  } catch { return null; }
}

export async function POST(request: NextRequest) {
  if (!databaseTargetAllowed(process.env, new URL(request.url).hostname)) return privateJson({ error: 'Production account configuration is not ready.' }, { status: 503 });
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== new URL(request.url).origin)) return privateJson({ error: 'Cross-origin account request rejected.' }, { status: 403 });
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return privateJson({ error: 'Account registration is not configured.' }, { status: 503 });

  let body: { email?: unknown; password?: unknown; fullName?: unknown };
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected object');
    body = parsed as typeof body;
  }
  catch { return privateJson({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128 || fullName.length < 2) {
    return privateJson({ error: 'Provide your name, a valid email and a password of at least 8 characters.' }, { status: 400 });
  }

  try {
    const redirect = confirmationUrl();
    const endpoint = new URL(`${url}/auth/v1/signup`);
    if (redirect) endpoint.searchParams.set('redirect_to', redirect);
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key },
      body: JSON.stringify({ email, password, data: { full_name: fullName } }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    const data = await upstream.json() as { access_token?: string | null; refresh_token?: string | null; expires_in?: number; id?: unknown; user?: { id?: unknown } };
    if (!upstream.ok) return privateJson({ error: upstream.status === 429 ? 'Too many attempts. Try again later.' : 'Registration could not be completed. Check your details or sign in if you already registered.' }, { status: upstream.status >= 500 ? 502 : upstream.status });
    if (!data || typeof data !== 'object' || Array.isArray(data) || Boolean(data.access_token) !== Boolean(data.refresh_token) || (data.access_token != null && typeof data.access_token !== 'string') || (data.refresh_token != null && typeof data.refresh_token !== 'string')) return privateJson({ error: 'Account service returned an incomplete response.' }, { status: 502 });
    if (!data.access_token && typeof data.id !== 'string' && typeof data.user?.id !== 'string') return privateJson({ error: 'Account service returned an incomplete response.' }, { status: 502 });
    const response = privateJson({
      ok: true,
      confirmationRequired: !data.access_token,
      message: data.access_token ? 'Your account is ready.' : 'Check your email to confirm your account before signing in.',
    });
    if (data.access_token && data.refresh_token) {
      const options = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
      response.cookies.set('rp_access_token', data.access_token, { ...options, maxAge: Math.max(0, Math.min(Number.isFinite(data.expires_in) ? Math.floor(data.expires_in!) : 3600, 3600)) });
      response.cookies.set('rp_refresh_token', data.refresh_token, { ...options, maxAge: 60 * 60 * 24 * 30 });
    }
    return response;
  } catch {
    return privateJson({ error: 'Account service is temporarily unavailable.' }, { status: 502 });
  }
}
