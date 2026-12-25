import { NextRequest, NextResponse } from 'next/server';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';
import { verifyN8nCallback } from '@/lib/n8n';
import { applyN8nCallback, type CallbackStatus } from '@/lib/automationRunState';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Callback storage is not configured.' }, { status: 503 });
  const rawBody = await request.text();
  const timestamp = request.headers.get('x-red-planet-timestamp');
  const suppliedSignature = request.headers.get('x-red-planet-signature');
  if (!verifyN8nCallback(rawBody, timestamp, suppliedSignature)) {
    return NextResponse.json({ error: 'Invalid or expired n8n signature.' }, { status: 401 });
  }

  let body: { runId?: unknown; status?: unknown; result?: unknown; errorSummary?: unknown; externalExecutionId?: unknown };
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected object');
    body = parsed as typeof body;
  } catch { return NextResponse.json({ error: 'Invalid callback JSON.' }, { status: 400 }); }

  const runId = typeof body.runId === 'string' ? body.runId : '';
  const status = typeof body.status === 'string' ? body.status : '';
  if (!UUID.test(runId) || !['running', 'succeeded', 'failed', 'blocked'].includes(status)) {
    return NextResponse.json({ error: 'Invalid callback run ID or status.' }, { status: 400 });
  }
  const result = typeof body.result === 'object' && body.result !== null && !Array.isArray(body.result)
    ? body.result : {};
  const errorSummary = typeof body.errorSummary === 'string' ? body.errorSummary.slice(0, 500) : null;
  const externalExecutionId = typeof body.externalExecutionId === 'string'
    ? body.externalExecutionId.slice(0, 200) : null;

  try {
    const outcome = await applyN8nCallback(supabaseAdmin, {
      runId,
      status: status as CallbackStatus,
      result: result as Record<string, unknown>,
      errorSummary,
      externalExecutionId,
    }, new Date().toISOString());
    if (outcome === 'not_found') return NextResponse.json({ error: 'Workflow run not found.' }, { status: 404 });
    if (outcome === 'conflict') return NextResponse.json({ error: 'Callback conflicts with the current run state.' }, { status: 409 });
    return NextResponse.json({ ok: true, runId, status, duplicate: outcome === 'duplicate' });
  } catch (error) {
    console.error('n8n callback update failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not record the n8n workflow result.' }, { status: 503 });
  }
}
