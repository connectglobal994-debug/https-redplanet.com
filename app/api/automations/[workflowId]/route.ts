import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';
import { isN8nConfigured } from '@/lib/n8n';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ workflowId: string }> },
) {
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity) return NextResponse.json({ error: 'Account roles could not be verified.' }, { status: 503 });
  if (!identity.roles.some((role) => ['administrator', 'platform_owner', 'department_manager'].includes(role))) {
    return NextResponse.json({ error: 'An administrator or department manager role is required.' }, { status: 403 });
  }
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Workflow management is not configured.' }, { status: 503 });

  const { workflowId } = await context.params;
  if (!UUID.test(workflowId)) return NextResponse.json({ error: 'Invalid workflow identifier.' }, { status: 400 });

  let body: { status?: unknown };
  try { body = await request.json() as { status?: unknown }; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const status = typeof body.status === 'string' ? body.status : '';
  if (!['enabled', 'paused', 'draft'].includes(status)) {
    return NextResponse.json({ error: 'Choose enabled, paused or draft.' }, { status: 400 });
  }
  if (status === 'enabled' && !isN8nConfigured()) {
    return NextResponse.json({
      error: 'n8n is not connected yet. Add the server-only N8N_WEBHOOK_URL and N8N_SHARED_SECRET before enabling external workflows.',
      status: 'N8N_NOT_CONFIGURED',
    }, { status: 409 });
  }

  try {
    const rows = await supabaseAdmin<Array<{ id: string; workflow_key: string; status: string; enabled: boolean }>>(
      'rp_automation_workflows?id=eq.' + workflowId + '&select=id,workflow_key,status,enabled&limit=1',
    );
    if (!rows[0]) return NextResponse.json({ error: 'Workflow not found.' }, { status: 404 });
    const updated = await supabaseAdmin<Array<{ id: string; workflow_key: string; status: string; enabled: boolean }>>(
      'rp_automation_workflows?id=eq.' + workflowId,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ status, enabled: status === 'enabled', updated_at: new Date().toISOString() }),
      },
    );
    return NextResponse.json({ ok: true, workflow: updated[0] });
  } catch (error) {
    console.error('Automation workflow update failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not update this automation.' }, { status: 503 });
  }
}
