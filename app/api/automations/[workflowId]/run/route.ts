import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { safeAutomationRunRequest, automationReleaseEnabled, workflowReadiness, automationSameOrigin } from '@/lib/automationReleasePolicy';

import {isN8nConfigured} from '@/lib/n8n';
import {hasSupabaseAdminConfig} from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const tokenOf = (request: NextRequest) =>
  request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  ?? request.cookies.get('rp_access_token')?.value
  ?? null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ workflowId: string }> },
) {
  if(!automationSameOrigin(request))return NextResponse.json({error:"Cross-origin request rejected."},{status:403});
  const userId = await getAuthenticatedUserId(request);
  const url = baseUrl();
  const key = publicKey();
  const token = tokenOf(request);
  if (!userId || !token) return NextResponse.json({ error: 'Sign in before requesting a workflow run.' }, { status: 401 });
  if (!url || !key) return NextResponse.json({ error: 'Workflow service is not configured.' }, { status: 503 });

  const { workflowId } = await context.params;
  if (!UUID.test(workflowId)) return NextResponse.json({ error: 'Invalid workflow identifier.' }, { status: 400 });

  let body: { payload?: unknown };
  try { const parsed: unknown = await request.json(); if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected object'); body = parsed as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const payload = body.payload === undefined ? {} : body.payload;
  if (!safeAutomationRunRequest(payload)) return NextResponse.json({ error: 'Invalid or sensitive workflow payload.' }, { status: 400 });
  if (!automationReleaseEnabled(process.env)) return NextResponse.json({ error: 'Workflow execution is paused.' }, { status: 409 });
  try {
    const workflowResponse = await fetch(
      url + '/rest/v1/rp_automation_workflows?id=eq.' + workflowId + '&select=id,workflow_key,name,enabled,status,requires_approval,integration_key&limit=1',
      { headers: { apikey: key, Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(8000) },
    );
    if (!workflowResponse.ok) return NextResponse.json({ error: 'Could not verify this workflow.' }, { status: 503 });
    const workflows = await workflowResponse.json() as Array<{
      id: string; workflow_key: string; name: string; enabled: boolean; status: string; requires_approval: boolean; integration_key:string;
    }>;
    const workflow = workflows[0];
    if (!workflow) return NextResponse.json({ error: 'Workflow not found.' }, { status: 404 });
    if (!workflow.enabled || workflow.status !== 'enabled') {
      return NextResponse.json({ error: 'This workflow is not enabled. An administrator must complete its setup first.', status: workflow.status }, { status: 409 });
    }
    if (!workflow.requires_approval) {
      return NextResponse.json({ error: 'This workflow is not configured for the approval-first execution path.' }, { status: 409 });
    }

    const readiness=workflowReadiness(workflow.workflow_key,workflow.integration_key,process.env,isN8nConfigured(),hasSupabaseAdminConfig());
    if(!readiness.ready)return NextResponse.json({error:'Workflow activation has not passed all approval and integration checks.'},{status:409});

    const recentResponse = await fetch(
      url + '/rest/v1/rp_automation_runs?requested_by=eq.' + userId + '&created_at=gte.' + encodeURIComponent(new Date(Date.now() - 60 * 60 * 1000).toISOString()) + '&select=id&limit=10',
      { headers: { apikey: key, Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(8000) },
    );
    if (!recentResponse.ok) return NextResponse.json({ error: 'Workflow limits could not be verified.' }, { status: 503 });
    {
      const recent = await recentResponse.json() as Array<{ id: string }>;
      if (recent.length >= 10) return NextResponse.json({ error: 'Workflow request limit reached. Try again later.' }, { status: 429 });
    }

    const createResponse = await fetch(url + '/rest/v1/rp_automation_runs', {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        workflow_id: workflow.id,
        requested_by: userId,
        trigger_payload: payload,
        status: 'awaiting_approval',
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!createResponse.ok) {
      console.error('Automation run request failed:', createResponse.status);
      return NextResponse.json({ error: 'The workflow request could not be saved.' }, { status: 503 });
    }
    const runs = await createResponse.json() as Array<{ id: string; status: string; created_at: string }>;
    return NextResponse.json({
      ok: true,
      run: runs[0],
      message: 'Run request saved. It is waiting for an authorized reviewer before n8n receives it.',
    }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    console.error('Automation run request failed');
    return NextResponse.json({ error: 'Could not request this workflow run.' }, { status: 503 });
  }
}
