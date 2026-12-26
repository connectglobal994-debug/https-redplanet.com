import {verifyComposioWhatsAppNumber} from '@/lib/composioConnection';
import {whatsAppInboundConfigured} from '@/lib/whatsappInbound';
import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';
import { isN8nConfigured } from '@/lib/n8n';
import { workflowReadiness, automationSameOrigin } from '@/lib/automationReleasePolicy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ workflowId: string }> },
) {
  if(!automationSameOrigin(request))return NextResponse.json({error:"Cross-origin request rejected."},{status:403});
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity) return NextResponse.json({ error: 'Account roles could not be verified.' }, { status: 503 });
  if (!identity.roles.some((role) => ['administrator', 'platform_owner', 'department_manager'].includes(role))) {
    return NextResponse.json({ error: 'An administrator or department manager role is required.' }, { status: 403 });
  }
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Workflow management is not configured.' }, { status: 503 });

  const { workflowId } = await context.params;
  if (!UUID.test(workflowId)) return NextResponse.json({ error: 'Invalid workflow identifier.' }, { status: 400 });

  let body: { status?: unknown };
  try { const parsed: unknown = await request.json(); if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected object'); body = parsed as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const status = typeof body.status === 'string' ? body.status : '';
  if (!['enabled', 'paused', 'draft'].includes(status)) {
    return NextResponse.json({ error: 'Choose enabled, paused or draft.' }, { status: 400 });
  }
  if (status === 'enabled' && !identity.roles.some(role => ['administrator', 'platform_owner'].includes(role))) return NextResponse.json({ error: 'Owner or administrator approval is required to enable workflows.' }, { status: 403 });

  try {
    const rows = await supabaseAdmin<Array<{ id: string; workflow_key: string; integration_key: string; requires_approval: boolean; status: string; enabled: boolean }>>(
      'rp_automation_workflows?id=eq.' + workflowId + '&select=id,workflow_key,integration_key,requires_approval,status,enabled&limit=1',
    );
    if (!rows[0]) return NextResponse.json({ error: 'Workflow not found.' }, { status: 404 });
    if (status === 'enabled') {
      const readiness = workflowReadiness(rows[0].workflow_key, rows[0].integration_key, process.env, isN8nConfigured(), hasSupabaseAdminConfig());
      if (!rows[0].requires_approval || !readiness.ready) return NextResponse.json({ error: 'This workflow is not released for approval-first execution.', missingRequirements: readiness.missing }, { status: 409 });
      if(rows[0].workflow_key==='whatsapp_inquiry_triage' && (!whatsAppInboundConfigured() ||
        !(await verifyComposioWhatsAppNumber().catch(()=>({verified:false}))).verified)){
        return NextResponse.json({error:'Confirm the configured WhatsApp Business number through Composio first.'},{status:409});
      }
    }
    const updated = await supabaseAdmin<Array<{ id: string; workflow_key: string; status: string; enabled: boolean }>>(
      'rp_automation_workflows?id=eq.' + workflowId,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ status, enabled: status === 'enabled', updated_at: new Date().toISOString() }),
      },
    );
    return NextResponse.json({ ok: true, workflow: updated[0] });
  } catch {
    console.error('Automation workflow update failed');
    return NextResponse.json({ error: 'Could not update this automation.' }, { status: 503 });
  }
}
