import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { isN8nConfigured } from '@/lib/n8n';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view integration status.' }, { status: 401 });
  const configured = isN8nConfigured();
  return NextResponse.json({
    provider: 'n8n',
    configured,
    status: configured ? 'configured' : 'needs_setup',
    requiredServerVariables: configured ? [] : ['N8N_WEBHOOK_URL', 'N8N_SHARED_SECRET'],
    callbackPath: '/api/integrations/n8n/callback',
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
