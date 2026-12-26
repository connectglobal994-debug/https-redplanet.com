import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SELECT = 'id,user_id,environment,risk_per_trade_pct,max_daily_loss_pct,max_open_positions,bot_enabled,created_at,updated_at';

type TradingWorkspace = {
  id: string;
  user_id: string;
  environment: 'demo' | 'live_pending';
  risk_per_trade_pct: number;
  max_daily_loss_pct: number;
  max_open_positions: number;
  bot_enabled: boolean;
  created_at: string;
  updated_at: string;
};

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in to view your trading workspace.', 401);
  if (!hasSupabaseAdminConfig()) return jsonError('Trading workspace storage is not configured.', 503);

  try {
    const query = new URLSearchParams({ user_id: `eq.${userId}`, select: SELECT, limit: '1' });
    const rows = await supabaseAdmin<TradingWorkspace[]>(`trading_workspaces?${query.toString()}`);
    return NextResponse.json({
      workspace: rows[0] ?? null,
      executionAvailable: false,
      message: 'This workspace manages demo risk preferences only. Broker connectivity and trade execution are not enabled by this endpoint.',
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Trading workspace read failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Could not load the trading workspace. Check the database configuration and migrations for this environment.', 503);
  }
}

export async function PUT(request: NextRequest) {
  if (request.headers.get('sec-fetch-site')==='cross-site' || (request.headers.has('origin') && request.headers.get('origin')!==new URL(request.url).origin)) return jsonError('Cross-origin request rejected.',403);
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in before changing trading preferences.', 401);
  if (!hasSupabaseAdminConfig()) return jsonError('Trading workspace storage is not configured.', 503);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return jsonError('Request body must be a JSON object.', 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonError('A valid JSON body is required.', 400);
  }

  const riskPerTrade = body.riskPerTradePct === undefined ? 0.5 : body.riskPerTradePct;
  const maxDailyLoss = body.maxDailyLossPct === undefined ? 2 : body.maxDailyLossPct;
  const maxOpenPositions = body.maxOpenPositions === undefined ? 3 : body.maxOpenPositions;

  if (typeof riskPerTrade !== 'number' || !Number.isFinite(riskPerTrade) || riskPerTrade < 0.01 || riskPerTrade > 2) {
    return jsonError('Risk per trade must be between 0.01% and 2.00%.', 400);
  }
  if (typeof maxDailyLoss !== 'number' || !Number.isFinite(maxDailyLoss) || maxDailyLoss < 0.1 || maxDailyLoss > 5 || maxDailyLoss < riskPerTrade) {
    return jsonError('Maximum daily loss must be between 0.10% and 5.00%, and cannot be below risk per trade.', 400);
  }
  if (typeof maxOpenPositions !== 'number' || !Number.isInteger(maxOpenPositions) || maxOpenPositions < 1 || maxOpenPositions > 10) {
    return jsonError('Maximum open positions must be a whole number between 1 and 10.', 400);
  }

  try {
    const rows = await supabaseAdmin<TradingWorkspace[]>('trading_workspaces?on_conflict=user_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        user_id: userId,
        environment: 'demo',
        risk_per_trade_pct: riskPerTrade,
        max_daily_loss_pct: maxDailyLoss,
        max_open_positions: maxOpenPositions,
        bot_enabled: false,
      }),
    });
    return NextResponse.json({
      ok: true,
      workspace: rows[0] ?? null,
      executionAvailable: false,
      message: 'Demo risk preferences saved. The bot remains disabled and no broker order can be placed from this endpoint.',
    }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Trading workspace update failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Could not save trading preferences. Check the database configuration and migrations for this environment.', 503);
  }
}
