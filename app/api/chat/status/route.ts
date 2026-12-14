import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) {
    return NextResponse.json(
      { error: 'Sign in to view AI provider status.' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  // Keep this registry aligned with the provider order in /api/chat.
  // Only expose whether a server-side credential exists, never the credential itself.
  const providers = [
    {
      id: 'openai',
      name: 'OpenAI',
      configured: Boolean(process.env.OPENAI_API_KEY),
      capabilities: ['general_chat', 'project_context', 'file_analysis', 'web_research', 'citations'],
    },
    {
      id: 'anthropic',
      name: 'Claude',
      configured: Boolean(process.env.ANTHROPIC_API_KEY),
      capabilities: ['general_chat'],
    },
    {
      id: 'gemini',
      name: 'Gemini',
      configured: Boolean(process.env.GEMINI_API_KEY),
      capabilities: ['general_chat'],
    },
  ];

  const configuredProviders = providers.filter((provider) => provider.configured);
  const openAiAvailable = Boolean(process.env.OPENAI_API_KEY);

  return NextResponse.json({
    providers,
    modelModeAvailable: configuredProviders.length > 0,
    defaultMode: configuredProviders.length > 0 ? 'model' : 'reference',
    primaryProvider: configuredProviders?.[0]?.id ?? null,
    capabilities: {
      webResearch: openAiAvailable,
      sourceCitations: openAiAvailable,
      privateProjectContext: true,
      privateTextFileAnalysis: true,
    },
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
