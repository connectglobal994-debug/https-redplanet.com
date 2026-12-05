import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const base = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const key = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

function accessToken(request: NextRequest) {
  return request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
    ?? request.cookies.get('rp_access_token')?.value ?? null;
}
function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}
async function db<T>(url: string, publicKey: string, token: string, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('apikey', publicKey);
  headers.set('Authorization', 'Bearer ' + token);
  headers.set('Content-Type', 'application/json');
  const response = await fetch(url + '/rest/v1/' + path, { ...init, headers, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  const raw = await response.text();
  if (!response.ok) throw new Error('Supabase request failed (' + response.status + '): ' + raw.slice(0, 160));
  return (raw ? JSON.parse(raw) : undefined) as T;
}
async function session(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  const token = accessToken(request);
  const url = base();
  const publicKey = key();
  if (!userId || !UUID.test(userId) || !token) return { response: fail('Sign in to access Automation Command.', 401) } as const;
  if (!url || !publicKey) return { response: fail('Automation service is not configured.', 503) } as const;
  try {
    const permitted = await db<boolean>(url, publicKey, token, 'rpc/has_redplanet_role', {
      method: 'POST', body: JSON.stringify({ required_roles: ['administrator', 'platform_owner', 'department_manager'] }),
    });
    if (!permitted) return { response: fail('You do not have permission to manage automation workflows.', 403) } as const;
  } catch {
    return { response: fail('Could not verify automation permissions. Check the automation schema migration and role service.', 503) } as const;
  }
  return { userId, token, url, publicKey } as const;
}

export async function GET(request: NextRequest) {
  const s = await session(request);
  if ('response' in s) return s.response;
  try {
    const [workflows, runs] = await Promise.all([
      db<Array<Record<string, unknown>>>(s.url, s.publicKey, s.token, 'rp_automation_workflows?select=id,workflow_key,name,category,description,integration_key,trigger_type,requires_approval,enabled,status,last_run_at&order=category.asc,name.asc'),
      db<Array<Record<string, unknown>>>(s.url, s.publicKey, s.token, 'rp_automation_runs?select=id,workflow_id,status,error_summary,created_at,finished_at&order=created_at.desc&limit=20'),
    ]);
    return NextResponse.json({ workflows, runs, integration: { n8n: process.env.N8N_WEBHOOK_BASE_URL ? 'configured' : 'not_configured' } }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Automation registry read failed:', error instanceof Error ? error.message : 'unknown');
    return fail('Automation registry is not available in this environment yet. Apply and verify its reviewed migration first.', 503);
  }
}

export async function POST(request: NextRequest) {
  const s = await session(request);
  if ('response' in s) return s.response;
  let body: { workflowId?: unknown; note?: unknown };
  try { body = await request.json() as { workflowId?: unknown; note?: unknown }; }
  catch { return fail('A valid JSON body is required.', 400); }
  const workflowId = typeof body.workflowId === 'string' ? body.workflowId : '';
  if (!UUID.test(workflowId)) return fail('Choose a valid workflow.', 400);
  try {
    const rows = await db<Array<{ id: string; workflow_key: string; requires_approval: boolean; enabled: boolean }>>(
      s.url, s.publicKey, s.token,
      'rp_automation_workflows?id=eq.' + workflowId + '&select=id,workflow_key,requires_approval,enabled',
    );
    const workflow = rows[0];
    if (!workflow) return fail('Workflow not found.', 404);
    if (!workflow.enabled) return fail('This workflow is not enabled. Configure and test its integration before requesting a run.', 409);
    if (!workflow.requires_approval) return fail('Automatic execution is not enabled by this endpoint. All runs require an approval record.', 409);
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';
    const runs = await db<Array<Record<string, unknown>>>(s.url, s.publicKey, s.token, 'rp_automation_runs', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ workflow_id: workflow.id, requested_by: s.userId, trigger_payload: { source: 'automation_command', note }, status: 'awaiting_approval' }),
    });
    return NextResponse.json({ run: runs[0], message: 'Run request recorded for approval. No external workflow has been started.' }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Automation run request failed:', error instanceof Error ? error.message : 'unknown');
    return fail('Could not record the run request. Check the registry migration and row-level security policies.', 503);
  }
}
