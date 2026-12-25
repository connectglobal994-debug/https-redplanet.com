import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';
import { dispatchN8nAutomation, isN8nConfigured } from '@/lib/n8n';
import { claimApprovedRun, readRun, recordDispatchAcknowledgement, recordUnconfirmedDispatch } from '@/lib/automationRunState';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ runId: string }> },
) {
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity) return NextResponse.json({ error: 'Account roles could not be verified.' }, { status: 503 });
  if (!identity.roles.some((role) => ['administrator', 'platform_owner'].includes(role))) {
    return NextResponse.json({ error: 'Only an administrator or platform owner can approve workflow execution.' }, { status: 403 });
  }
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Workflow execution is not configured.' }, { status: 503 });
  if (!isN8nConfigured()) return NextResponse.json({ error: 'n8n is not connected. Configure the server-side webhook and shared secret first.' }, { status: 503 });

  const { runId } = await context.params;
  if (!UUID.test(runId)) return NextResponse.json({ error: 'Invalid run identifier.' }, { status: 400 });

  try {
    const runs = await supabaseAdmin<Array<{
      id: string; workflow_id: string; requested_by: string; trigger_payload: Record<string, unknown>; status: string;
    }>>('rp_automation_runs?id=eq.' + runId + '&select=id,workflow_id,requested_by,trigger_payload,status&limit=1');
    const run = runs[0];
    if (!run) return NextResponse.json({ error: 'Workflow run not found.' }, { status: 404 });
    if (run.status !== 'awaiting_approval') return NextResponse.json({ error: 'This run is no longer awaiting approval.' }, { status: 409 });

    const workflows = await supabaseAdmin<Array<{
      id: string; workflow_key: string; name: string; enabled: boolean; status: string;
      requires_approval: boolean; action_config: Record<string, unknown>;
    }>>('rp_automation_workflows?id=eq.' + run.workflow_id + '&select=id,workflow_key,name,enabled,status,requires_approval,action_config&limit=1');
    const workflow = workflows[0];
    if (!workflow || !workflow.enabled || workflow.status !== 'enabled' || !workflow.requires_approval) {
      return NextResponse.json({ error: 'The workflow is not enabled or its approval gate has changed.' }, { status: 409 });
    }

    const sentAt = new Date().toISOString();
    const claimed = await claimApprovedRun(supabaseAdmin, runId, sentAt);
    if (!claimed) return NextResponse.json({ error: 'This run has already been claimed or is no longer awaiting approval.' }, { status: 409 });

    let dispatched: Awaited<ReturnType<typeof dispatchN8nAutomation>>;
    try {
      dispatched = await dispatchN8nAutomation({
        event: 'automation.approved_run',
        runId: run.id,
        workflowId: workflow.id,
        workflowKey: workflow.workflow_key,
        workflowName: workflow.name,
        requestedBy: run.requested_by,
        triggerPayload: run.trigger_payload || {},
        actionConfig: workflow.action_config || {},
        approvalRequired: true,
        callbackPath: '/api/integrations/n8n/callback',
        sentAt,
      });
    } catch (error) {
      // A timeout may occur after n8n accepted the run. Leave it claimed, never
      // resend automatically and allow a later authenticated callback to resolve it.
      await recordUnconfirmedDispatch(supabaseAdmin, runId).catch(() => undefined);
      console.error('Approved automation delivery unconfirmed:', error instanceof Error ? error.message : 'unknown error');
      return NextResponse.json({ error: 'Delivery not confirmed. Reconcile the run ID in n8n before retrying.', runId }, { status: 502 });
    }

    if (dispatched.executionId) {
      await recordDispatchAcknowledgement(supabaseAdmin, runId, dispatched.executionId)
        .catch(() => console.error('Could not record n8n dispatch acknowledgement:', runId));
    }
    // The provider callback may have completed before the HTTP response returned.
    const latest = await readRun(supabaseAdmin, runId).catch(() => null);
    return NextResponse.json({ ok: true, run: latest ?? claimed, message: 'Approved run dispatched to n8n.' });
  } catch (error) {
    console.error('Approved automation dispatch failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'The approved workflow could not be dispatched to n8n.' }, { status: 502 });
  }
}
