import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasAnyRedPlanetRole } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const FINANCE_ROLES = ['administrator', 'platform_owner', 'finance_operator'] as const;
const PRODUCT_KEYS = new Set([
  'single_submission',
  'ep_submission',
  'album_submission',
  'music_video_submission',
  'distribution_delivery',
]);

type FinanceAuth = { userId: string; response?: never } | { userId?: never; response: NextResponse };

async function authorize(request: NextRequest): Promise<FinanceAuth> {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return { response: NextResponse.json({ error: 'Sign in to manage Music submission pricing.' }, { status: 401 }) };
  if (!(await hasAnyRedPlanetRole(request, FINANCE_ROLES))) {
    return { response: NextResponse.json({ error: 'Finance Operator, Administrator or Platform Owner access is required.' }, { status: 403 }) };
  }
  if (!hasSupabaseAdminConfig()) {
    return { response: NextResponse.json({ error: 'Music pricing services are not configured.' }, { status: 503 }) };
  }
  return { userId };
}

export async function GET(request: NextRequest) {
  const auth = await authorize(request);
  if ('response' in auth) return auth.response;
  try {
    const products = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_music_submission_products?select=product_key,name,description,currency,price_minor,active,approval_note,updated_at&order=name.asc'
    );
    return NextResponse.json({ products }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Music pricing admin read failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load Music submission products.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await authorize(request);
  if (auth.response) return auth.response;

  let body: {
    productKey?: unknown;
    priceMinor?: unknown;
    currency?: unknown;
    active?: unknown;
    approvalNote?: unknown;
  };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const productKey = typeof body.productKey === 'string' ? body.productKey : '';
  const priceMinor = body.priceMinor === null ? null : Number(body.priceMinor);
  const currency = typeof body.currency === 'string' ? body.currency.trim().toUpperCase() : 'KES';
  const active = body.active === true;
  const approvalNote = typeof body.approvalNote === 'string' ? body.approvalNote.trim().slice(0, 1000) : '';

  if (!PRODUCT_KEYS.has(productKey)) {
    return NextResponse.json({ error: 'Choose a registered Music submission product.' }, { status: 400 });
  }
  if (currency !== 'KES') {
    return NextResponse.json({ error: 'Music submission launch pricing is configured in KES.' }, { status: 400 });
  }
  if (priceMinor !== null && (!Number.isSafeInteger(priceMinor) || priceMinor <= 0)) {
    return NextResponse.json({ error: 'Enter a positive whole amount in minor KES units, or leave the price blank.' }, { status: 400 });
  }
  if (active && (priceMinor === null || approvalNote.length < 20)) {
    return NextResponse.json({
      error: 'A positive approved price and a management approval note of at least 20 characters are required before activation.',
    }, { status: 400 });
  }

  try {
    const existing = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_music_submission_products?product_key=eq.' + encodeURIComponent(productKey)
      + '&select=product_key&limit=1'
    );
    if (!existing[0]) return NextResponse.json({ error: 'This Music submission product is not registered.' }, { status: 404 });

    const products = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_music_submission_products?product_key=eq.' + encodeURIComponent(productKey),
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          price_minor: priceMinor,
          currency,
          active,
          approval_note: approvalNote || 'Price not yet approved; checkout remains disabled.',
          updated_at: new Date().toISOString(),
        }),
      }
    );
    return NextResponse.json({
      ok: true,
      product: products[0] ?? null,
      message: active
        ? 'Approved price saved. Provider credentials and payment verification must also be ready before checkout is enabled.'
        : 'Product saved as inactive. Members cannot check out against an inactive price.',
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Music pricing admin update failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not save Music submission pricing.' }, { status: 503 });
  }
}
