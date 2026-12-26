import {after} from 'next/server';
import {readWorkflowSummary} from '@/lib/workflowSummary';
import {syncNotionSnapshot} from '@/lib/composioConnection';
import { NextRequest, NextResponse } from 'next/server';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';
import {safeAutomationPayload} from '@/lib/automationReleasePolicy';
import { verifyN8nCallback } from '@/lib/n8n';
import { applyN8nCallback, type CallbackStatus } from '@/lib/automationRunState';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Callback storage is not configured.' }, { status: 503 });
  if(Number(request.headers.get('content-length')||0)>24000)return NextResponse.json({error:'Callback body too large.'},{status:413});
  const rawBody = await request.text();
  if(Buffer.byteLength(rawBody,'utf8')>24000)return NextResponse.json({error:'Callback body too large.'},{status:413});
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
  if(!safeAutomationPayload(result))return NextResponse.json({error:'Invalid or sensitive callback result.'},{status:400});
  const errorSummary = status==='failed'||status==='blocked'?'Automation provider reported '+status+'. Review the provider execution securely.':null;
  const externalExecutionId = typeof body.externalExecutionId === 'string' && /^[A-Za-z0-9_.:-]{1,200}$/.test(body.externalExecutionId)
    ? body.externalExecutionId : null;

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
    if(outcome==='updated' && status!=='running' && process.env.RP_NOTION_SYNC_ON_COMPLETION==='true'){
      // A failed projection never replays an approved workflow. The desk can refresh it manually.
      after(async()=>{
        try {
          const {snapshot}=await readWorkflowSummary(supabaseAdmin,process.env.VERCEL_ENV);
          if(!(await syncNotionSnapshot(snapshot)).synced)console.warn('Notion status sync was not confirmed.');
        } catch { console.warn('Notion status sync failed. Refresh it from the automation desk.'); }
      });
    }
    return NextResponse.json({ ok: true, runId, status, duplicate: outcome === 'duplicate' });
  } catch (error) {
    console.error('n8n callback update failed');
    return NextResponse.json({ error: 'Could not record the n8n workflow result.' }, { status: 503 });
  }
}
