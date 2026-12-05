import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view AI provider status.' }, { status: 401 });

  const providers = [
    { id: 'anthropic', name: 'Claude', configured: Boolean(process.env.ANTHROPIC_API_KEY) },
    { id: 'gemini', name: 'Gemini', configured: Boolean(process.env.GEMINI_API_KEY) },
  ];
  return NextResponse.json({
    providers,
    modelModeAvailable: providers.some((provider) => provider.configured),
    defaultMode: providers.some((provider) => provider.configured) ? 'reference' : 'reference',
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
