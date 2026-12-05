import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ProviderStatus = { catalogAvailable: boolean; checkoutEnabled: boolean; planCount: number; currencies: string[]; environment: string | null };

async function readProviderStatus(provider: 'flutterwave' | 'paypal', url: string, key: string, token: string): Promise<ProviderStatus> {
  const response = await fetch(url + '/functions/v1/' + provider + '-list-plans', { method: 'GET', headers: { apikey: key, Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  const data = await response.json().catch(() => ({})) as { plans?: Array<{ currency?: string }>; checkout_enabled?: boolean; environment?: string };
  const plans = Array.isArray(data.plans) ? data.plans : [];
  return { catalogAvailable: response.ok && plans.length > 0, checkoutEnabled: response.ok && data.checkout_enabled === true, planCount: plans.length, currencies: [...new Set(plans.map((p) => String(p.currency || '').toUpperCase()).filter(Boolean))], environment: typeof data.environment === 'string' ? data.environment : null };
}

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  const token = request.cookies.get('rp_access_token')?.value;
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!userId || !token) return NextResponse.json({ error: 'Sign in to access payment configuration.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!url || !key) return NextResponse.json({ error: 'Payment configuration status is unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  try {
    const rolesResponse = await fetch(url + '/rest/v1/user_roles?select=role&user_id=eq.' + encodeURIComponent(userId), { headers: { apikey: key, Authorization: 'Bearer ' + token, Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!rolesResponse.ok) return NextResponse.json({ error: 'Administrator permissions could not be verified.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    const roles = await rolesResponse.json() as Array<{ role?: string }>;
    if (!roles.some((row) => row.role === 'administrator' || row.role === 'platform_owner')) return NextResponse.json({ error: 'Administrator or Platform Owner access is required.' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
    const results = await Promise.all([readProviderStatus('flutterwave', url, key, token), readProviderStatus('paypal', url, key, token)]);
    return NextResponse.json({ ok: true, checkoutMasterSwitch: results.some((item) => item.checkoutEnabled), providers: { flutterwave: results[0], paypal: results[1] }, paymentMethods: { mpesa: { status: 'pending', note: 'Local KES checkout requires a verified method-specific amount quote.' }, localCards: { status: results[0].checkoutEnabled ? 'provider-ready' : 'pending' } } }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return NextResponse.json({ error: 'Payment provider status could not be checked.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
}
