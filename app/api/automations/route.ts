import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { isN8nConfigured } from '@/lib/n8n';
import { automationReleaseEnabled, workflowReadiness } from '@/lib/automationReleasePolicy';
import { hasSupabaseAdminConfig } from '@/lib/supabaseAdmin';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const accessToken = (request: NextRequest) =>
  request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  ?? request.cookies.get('rp_access_token')?.value
  ?? null;

export async function GET(request: NextRequest) {
  const identity = await getVerifiedRedPlanetRoles(request);
  const userId = identity?.userId ?? await getAuthenticatedUserId(request);
  const url = baseUrl();
  const key = publicKey();
  const token = accessToken(request);
  if (!userId || !token) return NextResponse.json({ error: 'Sign in to view Red Planet workflows.' }, { status: 401 });
  if (!url || !key) return NextResponse.json({ error: 'Automation catalogue is not configured.' }, { status: 503 });

  try {
    const response = await fetch(
      url + '/rest/v1/rp_automation_workflows?select=id,workflow_key,name,category,description,integration_key,trigger_type,trigger_config,requires_approval,enabled,status,last_run_at,created_at,updated_at&order=category.asc,name.asc',
      {
        headers: { apikey: key, Authorization: 'Bearer ' + token, Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) {
      console.error('Automation catalogue read failed:', response.status);
      return NextResponse.json({ error: 'Could not load automation workflows.' }, { status: 503 });
    }
    const workflowRows = await response.json() as Array<Record<string, unknown>>;
    const canReviewRuns = Boolean(identity?.roles.some((role) => ['administrator', 'platform_owner'].includes(role)));
    const workflows = workflowRows.map(workflow => {
      const ready = workflowReadiness(String(workflow.workflow_key ?? ''), String(workflow.integration_key ?? ''), process.env, isN8nConfigured(), hasSupabaseAdminConfig());
      return { ...workflow, readiness: canReviewRuns ? ready : { ready: ready.ready, missing: [] } };
    });
    let pendingRuns: Array<{
      id: string;
      workflow_id: string;
      requested_by: string;
      trigger_payload: Record<string, unknown>;
      status: string;
      created_at: string;
    }> = [];

    if (canReviewRuns) {
      const runsResponse = await fetch(
        url + '/rest/v1/rp_automation_runs?status=eq.awaiting_approval&select=id,workflow_id,requested_by,trigger_payload,status,created_at&order=created_at.asc&limit=100',
        {
          headers: { apikey: key, Authorization: 'Bearer ' + token, Accept: 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!runsResponse.ok) {
        console.error('Automation approval queue read failed:', runsResponse.status);
        return NextResponse.json({ error: 'Could not load the workflow approval queue.' }, { status: 503 });
      }
      pendingRuns = await runsResponse.json() as typeof pendingRuns;
    }

    const providerConfigured = isN8nConfigured();
    const serverDispatchConfigured = hasSupabaseAdminConfig();
    const releaseEnabled = automationReleaseEnabled(process.env);
    const dispatchReady = providerConfigured && serverDispatchConfigured && releaseEnabled;
    return NextResponse.json({
      workflows,
      pendingRuns,
      canReviewRuns,
      integration: {
        provider: 'n8n',
        configured: providerConfigured,
        serverDispatchConfigured,
        dispatchReady,
        releaseEnabled,
        status: dispatchReady ? 'ready' : 'needs_setup',
        requiredServerVariables: [
          ...(!providerConfigured ? ['N8N_WEBHOOK_URL', 'N8N_SHARED_SECRET'] : []),
          ...(!serverDispatchConfigured ? ['SUPABASE_SECRET_KEY'] : []),
          ...(!releaseEnabled ? ['Owner release switch is paused'] : []),
        ],
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    console.error('Automation catalogue request failed');
    return NextResponse.json({ error: 'Automation service is temporarily unavailable.' }, { status: 503 });
  }
}
