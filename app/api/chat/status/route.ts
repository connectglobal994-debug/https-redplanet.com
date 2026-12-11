import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view AI provider status.' }, { status: 401 });

  const providers = [
    { id: 'openai', name: 'OpenAI · GPT', configured: Boolean(process.env.OPENAI_API_KEY), model: process.env.OPENAI_MODEL || 'gpt-6.2-sol' },
    { id: 'anthropic', name: 'Anthropic · Claude', configured: Boolean(process.env.ANTHROPIC_API_KEY), model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5' },
    { id: 'gemini', name: 'Google · Gemini', configured: Boolean(process.env.GEMINI_API_KEY), model: process.env.GEMINI_MODEL || 'gemini-3.6-flash' },
  ];
  return NextResponse.json({
    providers,
    modelModeAvailable: providers.some((provider) => provider.configured),
    defaultMode: 'reference',
    defaultProvider: 'auto',
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
