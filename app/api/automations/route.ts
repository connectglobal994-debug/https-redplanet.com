import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { isN8nConfigured } from '@/lib/n8n';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const accessToken = (request: NextRequest) =>
  request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  ?? request.cookies.get('rp_access_token')?.value
  ?? null;

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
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
    const workflows = await response.json();
    return NextResponse.json({
      workflows,
      integration: {
        provider: 'n8n',
        configured: isN8nConfigured(),
        status: isN8nConfigured() ? 'configured' : 'needs_setup',
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Automation catalogue request failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Automation service is temporarily unavailable.' }, { status: 503 });
  }
}
