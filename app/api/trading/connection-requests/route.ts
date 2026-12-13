import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';
import { parseTradingConnectionRequest } from '@/lib/tradingRules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const USER_FIELDS = 'id,broker_name,broker_server,requested_environment,status,created_at,updated_at';


function hasSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' } },
  );
}

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in to view your broker connection requests.', 401);
  if (!hasSupabaseAdminConfig()) return jsonError('Trading request storage is not configured.', 503);

  try {
    const query = new URLSearchParams({
      user_id: 'eq.' + userId,
      select: USER_FIELDS,
      order: 'created_at.desc',
      limit: '20',
    });
    const rows = await supabaseAdmin<Record<string, unknown>[]>(
      'trading_connection_requests?' + query.toString(),
    );
    return NextResponse.json(
      { requests: rows },
      { headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' } },
    );
  } catch (error) {
    console.error('Trading connection requests read failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Could not load your broker connection requests.', 503);
  }
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return jsonError('Cross-origin trading requests are not allowed.', 403);
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in before requesting a broker connection.', 401);
  if (!hasSupabaseAdminConfig()) return jsonError('Trading request storage is not configured.', 503);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('A valid JSON request body is required.', 400);
  }

  const parsed = parseTradingConnectionRequest(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  try {
    const pendingQuery = new URLSearchParams({
      user_id: 'eq.' + userId,
      status: 'in.(pending,in_review,action_required)',
      select: 'id',
      limit: '3',
    });
    const pending = await supabaseAdmin<Array<{ id: string }>>(
      'trading_connection_requests?' + pendingQuery.toString(),
    );
    if (pending.length >= 3) {
      return jsonError('You already have three broker requests awaiting review. Wait for the team to respond before submitting another.', 429);
    }

    const created = await supabaseAdmin<Array<Record<string, unknown>>>('trading_connection_requests', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        user_id: userId,
        provider: 'mt5',
        broker_name: parsed.value.brokerName,
        broker_server: parsed.value.brokerServer,
        requested_environment: 'demo',
        notes: parsed.value.notes,
        status: 'pending',
        staff_notes: null,
        assigned_to: null,
        reviewed_at: null,
        reviewed_by: null,
      }),
    });

    if (!created[0]?.id) {
      return jsonError('The broker request could not be confirmed. Please refresh before trying again.', 503);
    }

    const row = created[0];
    return NextResponse.json(
      {
        ok: true,
        request: {
          id: row.id,
          broker_name: row.broker_name,
          broker_server: row.broker_server,
          requested_environment: row.requested_environment,
          status: row.status,
          created_at: row.created_at,
          updated_at: row.updated_at,
        },
        executionAvailable: false,
        message: 'Your demo connection request was received. This does not connect MT5 or enable the trading bot.',
      },
      { status: 201, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' } },
    );
  } catch (error) {
    console.error('Trading connection request create failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Could not submit your broker connection request.', 503);
  }
}
