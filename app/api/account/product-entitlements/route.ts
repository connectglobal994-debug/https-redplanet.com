import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { supabaseUserRest } from '@/lib/supabaseUserRest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Subscription = {
  product_key: 'ai_chat' | 'ai_music';
  plan_code: string;
  provider: string;
  currency: string;
  amount_minor: number;
  status: string;
  current_period_start: string | null;
  current_period_end: string | null;
  verified_at: string | null;
};

function entitled(row: Subscription | undefined, now: number): boolean {
  if (!row || row.status !== 'active' || !row.verified_at) return false;
  if (!row.current_period_end) return true;
  const end = Date.parse(row.current_period_end);
  return Number.isFinite(end) && end > now;
}

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view your AI product access.' }, { status: 401 });

  try {
    const rows = await supabaseUserRest<Subscription[]>(
      request,
      'rp_product_subscriptions?user_id=eq.' + userId
        + '&select=product_key,plan_code,provider,currency,amount_minor,status,current_period_start,current_period_end,verified_at'
        + '&order=created_at.desc&limit=100',
    );
    const now = Date.now();
    const latest = (product: 'ai_chat' | 'ai_music') => rows.find((row) => row.product_key === product);
    const aiChat = latest('ai_chat');
    const aiMusic = latest('ai_music');
    const toProduct = (row: Subscription | undefined) => ({
      active: entitled(row, now),
      status: row?.status || 'inactive',
      planCode: row?.plan_code || null,
      provider: row?.provider || null,
      currency: row?.currency || null,
      amountMinor: row?.amount_minor ?? null,
      currentPeriodStart: row?.current_period_start || null,
      currentPeriodEnd: row?.current_period_end || null,
    });
    return NextResponse.json({
      products: {
        aiChat: toProduct(aiChat),
        aiMusic: toProduct(aiMusic),
      },
      separation: 'AI Chat and AI Music are independent products. An entitlement for one never grants access to the other.',
      checkoutAvailable: false,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI product entitlement read failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'AI product access could not be verified. Product subscriptions are not yet active on this deployment.' }, { status: 503 });
  }
}
